import {execute,UpstreamError,type Entry,type Job,type Journal,type Collection} from './collection.ts'
import {rank} from '../domain/ranking.ts'
import {requireValid} from '../domain/validation.ts'
import {topicDefaults} from '../domain/topics.ts'
import type {Versions} from './config.ts'
import type {Reviewer} from './review.ts'
import type {Automation} from './automation.ts'
import type {Research} from './research.ts'
import {assessed,panel,evaluate,type Judge,type Assessments} from './judge.ts'
import {searchContext,type SearchContext} from '../domain/relevance.ts'

export type RequestPlan={query:string,language:string,page:number,sort:string,field?:string}
export interface SearchProvider{
  id:string
  name:string
  perMinute?:number
  ready():boolean
  requiresReview?:boolean
  plans(input:{term:string,languages:string[],exclude:string[],after:string,context?:SearchContext,intent?:string}):RequestPlan[]
  search(plan:RequestPlan):Promise<Entry[]>
  expand?(term:string,entries:Entry[]):RequestPlan|undefined
}
export type Backend={provider:SearchProvider,daily:number,review?:Reviewer,manualOnly?:boolean}
export interface SearchJournal extends Journal,Assessments{
  selected():string[]
  select(id:string,chosen:boolean,snapshot:unknown):void
  reserve(provider:string,day:string,max:number):boolean
  availableAt(provider:string):number
  defer(provider:string,until:number):void
}
export function discovery(store:Versions,journal:SearchJournal,collection:Collection,backends:Backend[],clock=Date.now,judge?:Judge,studies?:Research,auto?:Automation){
  const run=execute(journal,clock)
  const busy=new Set<string>()
  function candidates(){
    const cfg=store.get()
    const selected=new Set(journal.selected())
    return assessed(rank(cfg,journal.evidence(),auto?.findings(cfg)),journal.judgments(),judge?.name)
      .map((c,i)=>({...c,position:i+1,chosen:selected.has(c.id)}))
  }
  function state(){
    const cfg=store.get()
    return {...collection.state(),candidates:candidates(),busy:busy.size>0,judge:judge?.name,studies:studies?.records(),auto:auto?.state(),
      topics:cfg.topics.filter(t=>t.enabled).map(({id,name})=>({id,name})),
      revision:cfg.revision,providers:backends.map(({provider:p,daily,manualOnly,review})=>({id:p.id,name:p.name,ready:p.ready(),manualOnly,blocked:p.requiresReview&&!review,
        max:daily,daily:Math.min(daily,cfg.limits?.[p.id]??daily)}))}
  }
  async function search(term?:string,contextId?:string,intent=''){
    const cfg=store.get()
    const topic=cfg.topics.find(t=>t.enabled&&t.id===contextId)
    requireValid(!contextId||topic,'所选主题不可用')
    const scope=term?'quick':'scheduled'
    if(busy.has(scope)){
      if(term)throw Error('手动搜索正在进行中')
      return
    }
    const hits=new Set<string>()
    const issues=new Set<string>()
    const counts={reviewed:0,relevant:0,unrelated:0,uncertain:0,unavailable:0}
    busy.add(scope)
    try{
      const topics=term?[{...(topic||topicDefaults),id:'quick',name:term,includeAny:[term],aliases:[]}]:cfg.topics.filter(t=>t.enabled&&t.search.enabled)
      const after=new Date(clock()-7*86400000).toISOString().slice(0,10)
      await Promise.all(backends.map(async({provider:p,daily:max,review,manualOnly})=>{
        if(!term&&manualOnly)return
        const daily=Math.min(max,cfg.limits?.[p.id]??max)
        if(!daily)return
        if(!p.ready()){issues.add(p.name+' 缺少密钥');return}
        if(p.requiresReview&&!review){issues.add(p.name+' 审查服务未配置');return}
        const reserve=()=>journal.reserve(p.id,new Date(clock()).toISOString().slice(0,10),daily)
        for(const t of topics){
          const context=intent?{zh:intent,en:intent}:searchContext(term?topic:t)
          const terms=[...new Set([...t.includeAny,...t.aliases])]
          for(const word of terms){
            const plans=p.plans({term:word,languages:t.languages,exclude:t.excludeAny,after,context,intent})
            for(const request of plans){
              if(journal.availableAt(p.id)>clock()){issues.add(p.name+' 限流中，请稍后重试');return}
              if(store.get().revision!==cfg.revision){issues.add('配置已变化');return}
              const key=JSON.stringify([p.id,t.id,word,request.query,request.sort,request.page,...(contextId?[contextId]:[]),...(intent?[intent]:[])])
              const job:Job={...request,key,label:t.name+' · '+p.name,minutes:t.search.everyMinutes,revision:cfg.revision,provider:p.id,topicId:t.id,term:word,contextId,intent}
              const result=await run(job,async()=>{
                if(p.perMinute&&!journal.reserve(p.id+':minute',String(Math.floor(clock()/60000)),p.perMinute))
                  throw new UpstreamError('分钟配额用尽',60000-clock()%60000)
                if(!reserve())throw new UpstreamError('当日配额用尽',86400000-clock()%86400000)
                let entries=await p.search(request)
                let audit=''
                if(review&&entries.length){
                  const allowed=store.get().revision===cfg.revision&&reserve()
                  try{
                    if(!allowed)throw Error()
                    entries=await review(word,intent||topic?.name||(!term?t.name:Object.values(context).join(' / ')),entries)
                  }catch{
                    const reason=allowed?'审查请求失败或返回格式异常':'配额不足或配置变更，未审查'
                    issues.add(p.name+' '+reason)
                    entries=entries.map(e=>({...e,review:{verdict:'unavailable',reason}}))
                    audit=' · '+reason
                  }
                  for(const e of entries){
                    counts[e.review!.verdict]++
                    if(e.review!.verdict!=='unavailable')counts.reviewed++
                  }
                  audit+=' · 审查通过 '+entries.filter(e=>e.review?.verdict==='relevant').length+' 条'
                }
                if(request===plans[0]){
                  const extra=p.expand?.(word,entries)
                  if(extra)plans.push(extra)
                }
                return {entries,address:request.query+' · '+request.sort+' · 第 '+request.page+' 页 · 返回 '+entries.length+' 条'+audit}
              },!!term)
              for(const key of result?.hits||[])hits.add(key)
              if(result?.state==='限流'){
                issues.add(p.name+' '+result.detail)
                journal.defer(p.id,result.next)
                return
              }
              if(result?.state==='失败'){issues.add(p.name+' '+result.detail);break}
            }
          }
        }
      }))
      return {hits:[...hits],issues:[...issues],counts}
    }finally{busy.delete(scope)}
  }
  async function action(input:{action:string,term?:string,id?:string,chosen?:boolean,revision?:number,limit?:number,contextId?:string,intent?:string}){
    if(input.action==='poll')await collection.poll(true)
    else if(input.action==='cancel'||input.action==='resume'){
      requireValid(studies&&input.id,'任务不可用')
      studies.cancel(input.id,input.action==='resume')
    }
    else if(input.action==='judge'){
      const backend=backends.find(b=>b.provider.id===judge?.quotaId)
      requireValid(judge&&backend&&backend.provider.ready(),'没有可用的评审模型或凭据')
      const cfg=store.get()
      const rows=candidates()
      const anchor=rows.find(c=>c.id===input.id)
      requireValid(anchor,'候选已失效，请刷新')
      if(anchor.judgment)return state()
      requireValid(!busy.has('judge'),'已有评审正在运行')
      const restricted=new Set(cfg.sources.filter(s=>s.credentialRef).map(s=>s.id))
      const publicEvidence=journal.evidence().filter(e=>!e.run.sourceId||!restricted.has(e.run.sourceId))
      const docs=panel(anchor,rows.filter(c=>!c.chosen&&!c.judgment),publicEvidence)
      requireValid(docs.length,'没有可评审证据')
      const limit=Math.min(backend.daily,cfg.limits?.[judge.quotaId]??backend.daily)
      requireValid(journal.availableAt(judge.quotaId)<=clock()&&journal.reserve(judge.quotaId,new Date(clock()).toISOString().slice(0,10),limit),'评审额度不足或限流中')
      busy.add('judge')
      try{
        const result=await evaluate(judge,docs,cfg.revision,clock())
        requireValid(store.get().revision===cfg.revision,'版本冲突，请刷新')
        const selected=journal.selected()
        requireValid(result.members.every(id=>id===anchor.id||!selected.includes(id)),'候选选择发生变化，请刷新')
        journal.saveJudgment(result)
      }finally{busy.delete('judge')}
    }
    else if(input.action==='limit'){
      const cfg=store.get()
      const backend=backends.find(b=>b.provider.id===input.id)
      requireValid(backend&&typeof input.limit==='number'&&Number.isSafeInteger(input.limit)&&input.limit>=0&&input.limit<=backend.daily,'超出服务端配额范围')
      requireValid(input.revision===cfg.revision,'版本冲突，请刷新')
      const limits={...cfg.limits,[backend.provider.id]:input.limit}
      requireValid(store.append({...cfg,limits,revision:cfg.revision+1},backend.provider.name+' 日配额 · '+input.limit),'版本冲突，请刷新')
      if(input.limit>(cfg.limits?.[backend.provider.id]??backend.daily))journal.defer(backend.provider.id,0)
    }
    else if(input.action==='search'){
      requireValid(typeof input.term==='string'&&input.term.trim()&&input.term.length<=100,'请输入 1–100 字的搜索词')
      requireValid(input.intent===undefined||typeof input.intent==='string'&&input.intent.length<=200,'检索意图限 200 字')
      const result=await search(input.term.trim(),input.contextId||undefined,input.intent?.trim())
      return {...state(),result}
    }else if(input.action==='select'){
      const candidate=candidates().find(c=>c.id===input.id)
      requireValid(candidate&&typeof input.chosen==='boolean','候选已失效')
      if(studies){
        const cfg=store.get(),e=candidate.evidence[0]
        const source=cfg.sources.find(s=>s.id===e.run.sourceId)
        if(input.chosen){
          requireValid(!source?.credentialRef&&candidate.url.startsWith('https://'),'只调研公开 HTTPS 证据')
          studies.enqueue({url:candidate.url,name:e.product||e.run.term||candidate.title.slice(0,60),title:candidate.title,text:candidate.summary,
            publisher:source?.publisher||e.owner||new URL(candidate.url).hostname,topic:candidate.matches[0].topic,config:cfg.revision,
            official:!!source?.official,observed:e.seen,published:e.published,origin:'selected',reason:'手动选入',sourceId:source?.id},e.key)
        }else{
          for(const task of studies.records())if(task.lead.url===candidate.url&&task.lead.origin==='selected'&&['running','queued','retry'].includes(task.status))studies.cancel(task.id)
        }
      }
      journal.select(candidate.id,input.chosen,{candidate,revision:store.get().revision,at:clock()})
    }else if(auto)auto.change(input)
    else throw Error('未知操作')
    return state()
  }
  return {state,action,search,tick:()=>Promise.all([collection.poll().then(()=>auto?.tick()),search()])}
}
export type Discovery=ReturnType<typeof discovery>
