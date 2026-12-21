import {execute,type Job} from './collection.ts'
import {requireValid} from '../domain/validation.ts'
import {topicDefaults} from '../domain/topics.ts'
import {searchContext} from '../domain/relevance.ts'
import type {Versions} from './config.ts'
import type {SearchJournal,Backend} from './searchPorts.ts'
import type {budget} from './budget.ts'

export function activeSearch(store:Versions,journal:SearchJournal,backends:Backend[],clock:()=>number,meter:ReturnType<typeof budget>,busy:Set<string>){
  const run=execute(journal,clock)
  async function search(term?:string,contextId?:string,intent='',languages?:string[]){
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
    const queries:{language:string,query:string,state:string,hits:number,relevant?:number}[]=[]
    busy.add(scope)
    try{
      const topics=term?[{...(topic||topicDefaults),languages:languages??topic?.languages??topicDefaults.languages,id:'quick',name:term,includeAny:[term],aliases:[]}]:cfg.topics.filter(t=>t.enabled&&t.search.enabled)
      const after=new Date(clock()-7*86400000).toISOString().slice(0,10)
      await Promise.all(backends.map(async backend=>{
        const {provider:p,review,manualOnly}=backend
        if(!term&&manualOnly)return
        if(meter.daily(backend)===0){if(term)issues.add(p.name+' 已关闭');return}
        if(!p.ready()){issues.add(p.name+' 缺少密钥');return}
        if(p.requiresReview&&!review){issues.add(p.name+' 审查服务未配置');return}
        let reused=false
        const service=meter.search(backend,0,()=>{reused=true})
        for(const t of topics){
          const context=intent?{zh:intent,en:intent}:searchContext(term?topic:t)
          const terms=[...new Set([...t.includeAny,...t.aliases])]
          for(const word of terms){
            if(store.get().revision!==cfg.revision){issues.add('配置已变化');return}
            const brief=intent||(term?topic:t)?.description||Object.values(context).join(' / ')
            const localized=await backend.planner?.({term:word,intent:brief,languages:t.languages,exclude:t.excludeAny})
            if(localized?.issues.length){
              for(const issue of localized.issues)issues.add(issue)
              const key=JSON.stringify(['planning',p.id,t.id,word,brief,t.languages,t.excludeAny,localized.planner])
              const at=clock(),last=journal.last(key)
              if(!last||last.next<=at||last.revision!==cfg.revision){
                journal.commit({key,at,minutes:5,next:at+300000,revision:cfg.revision,topicId:t.id,term:word,provider:p.id,
                  label:t.name+' · '+p.name+' 查询规划',planner:localized.planner,state:'失败',count:0,detail:localized.issues.join(' · ')},[])
              }
            }
            const plans=localized?localized.queries.flatMap(q=>p.plans({term:q.query,languages:[q.language],exclude:q.exclude,after})):
              p.plans({term:word,languages:t.languages,exclude:t.excludeAny,after,context,intent})
            for(const request of plans){
              if(store.get().revision!==cfg.revision){issues.add('配置已变化');return}
              const key=JSON.stringify([p.id,t.id,word,request.query,request.sort,request.page,...(contextId?[contextId]:[]),...(intent?[intent]:[]),
                ...(localized?[localized.planner,request.language,brief]:[])])
              const job:Job={...request,key,label:t.name+' · '+p.name,minutes:t.search.everyMinutes,revision:cfg.revision,provider:p.id,topicId:t.id,term:word,contextId,intent,planner:localized?.planner}
              let relevant:number|undefined
              const result=await run(job,async()=>{
                reused=false
                let entries=await service.search(request)
                let audit=reused?' · 复用近期查询':''
                if(review&&entries.length){
                  const allowed=store.get().revision===cfg.revision&&meter.tryReserve(backend)
                  try{
                    if(!allowed)throw Error()
                    entries=await review(word,brief,entries)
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
                  if(entries.every(e=>e.review?.verdict!=='unavailable')){
                    relevant=entries.filter(e=>e.review?.verdict==='relevant').length
                    audit+=' · 审查通过 '+relevant+' 条'
                  }
                }
                if(request===plans[0]){
                  const extra=p.expand?.(word,entries)
                  if(extra)plans.push(extra)
                }
                return {entries,address:request.query+' · '+request.sort+' · 第 '+request.page+' 页 · 返回 '+entries.length+' 条'+audit}
              },!!term)
              for(const key of result?.hits||[])hits.add(key)
              if(result)queries.push({language:request.language,query:request.query,state:result.state,hits:result.hits?.length??0,relevant})
              if(result?.state==='限流'){
                issues.add(p.name+' '+result.detail+'，'+new Date(result.next).toLocaleTimeString('zh-CN',{hour12:false})+' 后可重试')
                return
              }
              if(result?.state==='失败'){issues.add(p.name+' '+request.language+' '+result.detail);if(!localized)break}
            }
          }
        }
      }))
      return {hits:[...hits],issues:[...issues],counts,queries}
    }finally{busy.delete(scope)}
  }
  return search
}
