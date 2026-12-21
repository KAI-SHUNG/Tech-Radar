import {plan,sourceKey,type Source} from '../domain/sources.ts'
import type {Versions,Health} from './config.ts'

import type {Signal} from '../domain/ranking.ts'
export type Entry=Signal
export type Cursor={etag?:string,modified?:string}
export type Reader=(url:string,cursor:Cursor,credentials?:{host:string,token:string})=>Promise<{address:string,body:string,cursor:Cursor,unchanged?:boolean}>
export type Batch={entries:Entry[],address:string,cursor?:Cursor,unchanged?:boolean}
export type SourceAdapter=(s:Source,cursor:Cursor)=>Promise<Batch>
export type Job={key:string,label:string,revision:number,minutes:number,sourceId?:string,topicId?:string,
  provider?:string,query?:string,language?:string,page?:number,sort?:string,term?:string,field?:string,contextId?:string,intent?:string,planner?:string}
export type Run=Job & {at:number,next:number,state:string,count:number,detail:string,success?:number,failedSince?:number,cursor?:Cursor,hits?:string[]}
export type Evidence=Entry & {key:string,seen:number,observed:number,rank:number,run:Job,baseline:boolean}
export interface Journal{
  last(key:string):Run|undefined
  commit(run:Run,entries:Entry[]):Run
  logs():Run[]
  evidence():Evidence[]
}
export function publicRun({cursor,hits,key,...publicFields}:Run){return publicFields}
export class UpstreamError extends Error{
  retryMs:number
  constructor(message:string,retryMs=0){super(message);this.retryMs=retryMs}
}
export function connection(adapter:SourceAdapter){
  return async(s:Source):Promise<Health>=>{
    const checked=new Date().toISOString(),mode='联网检查'
    try{
      const r=await adapter(s,{})
      return {checked,mode,ok:true,address:r.address,entry:r.entries[0]?.title||'空列表',error:''}
    }catch(e){
      return {checked,mode,ok:false,address:s.endpoint,entry:'',error:e instanceof UpstreamError?e.message:'连接或解析失败'}
    }
  }
}
export function execute(journal:Journal,clock:()=>number){
  const active=new Set<string>()
  return async(job:Job,load:(cursor:Cursor)=>Promise<Batch>,force=false)=>{
    const previous=journal.last(job.key)
    const now=clock()
    const next=previous&&previous.minutes!==job.minutes&&previous.state!=='限流'?previous.at+job.minutes*60000:previous?.next
    if(active.has(job.key))return
    if(previous&&next&&now<next){
      if(!force)return
      if(previous.state==='限流'&&!job.provider)return
      // Interactive provider requests still pass through the shared meter and its cooldown.
    }
    active.add(job.key)
    try{
      const base={...job,count:0,at:now,next:now+job.minutes*60000}
      try{
        // A pre-F09 source can have an ETag without a saved list. Fetch that list once.
        const cold=job.sourceId&&previous?.success!==undefined&&previous.hits===undefined
        const batch=await load(cold?{}:previous?.cursor||{})
        return journal.commit({...base,state:'成功',success:now,detail:batch.address,
          ...(batch.unchanged&&job.sourceId?{hits:previous?.hits}:{}),
          cursor:batch.unchanged?previous?.cursor:batch.cursor},batch.entries)
      }catch(e){
        const err=e instanceof UpstreamError?e:new UpstreamError('网络、解析或写入失败')
        return journal.commit({...base,success:previous?.success,failedSince:previous?.failedSince??now,cursor:previous?.cursor,
          ...(job.sourceId?{hits:previous?.hits}:{}),
          state:err.retryMs?'限流':'失败',detail:err.message,next:clock()+(err.retryMs||Math.min(300000,job.minutes*60000))},[])
      }
    }finally{active.delete(job.key)}
  }
}
export function collection(versions:Versions,adapter:SourceAdapter,journal:Journal,clock=Date.now){
  const run=execute(journal,clock)
  function jobs(){
    const cfg=versions.get()
    return plan(cfg).map(p=>{
      const source=cfg.sources.find(s=>s.id===p.id)!
      const job:Job={key:sourceKey(source),sourceId:p.id,label:source.name,revision:cfg.revision,minutes:p.everyMinutes}
      return {source,job}
    })
  }
  async function poll(force=false,scope?:{sourceId?:string,topicId?:string}){
    const cfg=versions.get()
    for(const {source,job} of jobs()){
      if(versions.get().revision!==job.revision)break
      if(scope&&(source.credentialRef||scope.sourceId&&source.id!==scope.sourceId||
        scope.topicId&&!cfg.bindings.some(b=>b.enabled&&b.topicId===scope.topicId&&b.sourceId===source.id)))continue
      await run(job,c=>adapter(source,c),force)
    }
  }
  function streams(){
    const byKey=new Map(journal.evidence().filter(e=>e.run.sourceId).map(e=>[e.key,e]))
    return jobs().flatMap(({source,job})=>{
      const last=journal.last(job.key)
      if(source.credentialRef||!last)return []
      const entries=(last.hits??[]).flatMap(key=>{
        const e=byKey.get(key)
        return e&&e.run.key===job.key?[e]:[]
      })
      return [{source,entries,last}]
    })
  }
  function state(){
    const feed=streams().map(({source,entries,last})=>({id:source.id,name:source.name,state:last.state,
      entries:entries.map(({key,title,url,author,discussion,published,seen,baseline,run},i)=>
        ({key,title,url,author,discussion,published,seen,baseline,revision:run.revision,rank:i+1}))}))
    return {feed,sources:jobs().map(({job})=>{
      const last=journal.last(job.key)
      const since=last?.success??last?.failedSince??last?.at
      return {name:job.label,last:last&&publicRun(last),stale:since!==undefined&&clock()>=since+2*job.minutes*60000}
    }),logs:journal.logs().map(publicRun)}
  }
  return {poll,state,streams}
}
export type Collection=ReturnType<typeof collection>
