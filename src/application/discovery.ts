import type {Collection} from './collection.ts'
import {rank} from '../domain/ranking.ts'
import {requireValid} from '../domain/validation.ts'
import {topicDefaults,languageCodes} from '../domain/topics.ts'
import type {Versions} from './config.ts'
import type {Automation} from './automation.ts'
import type {OpenDiscovery} from './openDiscovery.ts'
import type {Research} from './research.ts'
import {assessed,panel,evaluate,type Judge} from './judge.ts'
import {activeSearch} from './activeSearch.ts'

import {budget} from './budget.ts'
import type {SearchJournal,Backend} from './searchPorts.ts'
export type {RequestPlan,SearchProvider,Backend,SearchJournal} from './searchPorts.ts'
export function discovery(store:Versions,journal:SearchJournal,collection:Collection,backends:Backend[],clock=Date.now,judge?:Judge,studies?:Research,auto?:Automation,meter=budget(store,journal,clock),open?:OpenDiscovery){
  const busy=new Set<string>()
  function candidates(){
    const cfg=store.get()
    const selected=new Set(journal.selected())
    const findings=auto?.findings(cfg)??new Map()
    for(const {key,lead} of open?.findings(cfg)??[])findings.set(key,[...(findings.get(key)??[]),lead])
    return assessed(rank(cfg,journal.evidence(),findings),journal.judgments(),judge?.name)
      .map((c,i)=>({...c,position:i+1,chosen:selected.has(c.id)}))
  }
  function state(){
    const cfg=store.get()
    return {...collection.state(),candidates:candidates(),busy:busy.size>0,judge:judge?.name,studies:studies?.records(),auto:auto?.state(),
      topics:cfg.topics.filter(t=>t.enabled).map(({id,name,languages})=>({id,name,languages})),
      languages:topicDefaults.languages,canOpen:!!open,
      revision:cfg.revision,providers:backends.map(backend=>meter.status(backend))}
  }
  const search=activeSearch(store,journal,backends,clock,meter,busy)
  async function action(input:{action:string,term?:string,id?:string,chosen?:boolean,revision?:number,limit?:number,contextId?:string,intent?:string,languages?:string[]}){
    if(input.action==='poll')await collection.poll(true)
    else if(input.action==='open'){
      requireValid(open,'未配置开放发现')
      requireValid(!busy.has('open'),'开放筛选正在运行')
      busy.add('open')
      let openResult
      try{
        const revision=store.get().revision
        await collection.poll(false,{sourceId:input.id,topicId:input.contextId})
        requireValid(store.get().revision===revision,'配置已变化，请重新筛选')
        openResult=await open.scan(input.contextId,input.id)
      }finally{busy.delete('open')}
      return {...state(),openResult}
    }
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
      requireValid(meter.tryReserve(backend),'评审额度不足或限流中')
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
      requireValid(backend&&backend.daily!==null&&typeof input.limit==='number'&&Number.isSafeInteger(input.limit)&&input.limit>=0&&input.limit<=backend.daily,'超出服务端配额范围')
      requireValid(input.revision===cfg.revision,'版本冲突，请刷新')
      const limits={...cfg.limits,[backend.provider.id]:input.limit}
      requireValid(store.append({...cfg,limits,revision:cfg.revision+1},backend.provider.name+' 日配额 · '+input.limit),'版本冲突，请刷新')
    }
    else if(input.action==='search'){
      requireValid(input.term===undefined||typeof input.term==='string'&&input.term.length<=100,'搜索词限 100 字')
      requireValid(input.intent===undefined||typeof input.intent==='string'&&input.intent.length<=200,'检索意图限 200 字')
      const term=input.term?.trim()||input.intent?.trim()
      requireValid(term,'请输入关键词或检索意图，或选择无关键词发现')
      const languages=input.languages
      requireValid(languages===undefined||Array.isArray(languages)&&languages.length>0&&languages.length<=10,'请填写 1–10 个语言代码')
      const result=await search(term,input.contextId||undefined,input.intent?.trim(),languages&&languageCodes(languages))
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
