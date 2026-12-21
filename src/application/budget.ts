import type {Backend,RequestPlan,SearchJournal,SearchProvider} from './searchPorts.ts'
import {UpstreamError,type Entry} from './collection.ts'
import type {Versions} from './config.ts'
import type {ModelProvider} from './ai.ts'
import {requireValid} from '../domain/validation.ts'

const day=(now:number)=>new Date(now).toISOString().slice(0,10)
const tomorrow=(now:number)=>now+86400000-now%86400000

export function budget(store:Versions,journal:SearchJournal,clock=Date.now){
  const cache=new Map<string,{expires:number,rows:Promise<Entry[]>}>()
  const queues=new Map<string,Promise<void>>()
  function daily({provider,daily}:Backend){
    // An unbounded route must ignore positive caps from older settings snapshots.
    return daily===null?null:Math.min(daily,store.get().limits?.[provider.id]??daily)
  }
  function status(b:Backend){
    const {provider:p,manualOnly,review}=b
    const now=clock(),limit=daily(b),used=journal.used(p.id,day(now))
    const minute=p.perMinute?journal.minuteReset(p.id,now,p.perMinute):0
    const until=Math.max(journal.availableAt(p.id),minute,limit&&used>=limit?tomorrow(now):0)
    return {id:p.id,name:p.name,ready:p.ready(),manualOnly,blocked:p.requiresReview&&!review,
      max:b.daily,daily:limit,used,perMinute:p.perMinute,authenticated:p.authenticated,retryAt:until>now?until:0}
  }
  function reserve(b:Backend,headroom=0){
    const {provider:p}=b
    const now=clock(),max=daily(b)
    requireValid(p.ready(),'未配置服务凭据')
    const until=journal.availableAt(p.id)
    if(until>now)throw new UpstreamError('上游限流中',until-now)
    if(p.perMinute){
      const reset=journal.minuteReset(p.id,now,p.perMinute)
      if(reset>now)throw new UpstreamError('本地分钟配额用尽',reset-now)
    }
    if(!journal.reserve(p.id,day(now),max===null?null:max-headroom))
      throw new UpstreamError('本地当日配额用尽',tomorrow(now)-now)
    if(p.perMinute)journal.recordRequest(p.id,now)
  }
  function tryReserve(b:Backend){
    try{reserve(b);return true}catch(e){if(e instanceof UpstreamError)return false;throw e}
  }
  function search(b:Backend,headroom=0,onReuse?:()=>void):SearchProvider{
    const p=b.provider
    async function request(plan:RequestPlan){
      reserve(b,headroom)
      try{return await p.search(plan)}
      catch(e){
        if(e instanceof UpstreamError&&e.retryMs)journal.defer(p.id,clock()+e.retryMs)
        throw e
      }finally{
        const reset=p.resetAt?.()
        if(reset&&reset>clock())journal.defer(p.id,reset)
      }
    }
    return {...p,search(plan){
      if(!p.cacheMs)return request(plan)
      const now=clock()
      for(const [key,value] of cache)if(value.expires<=now)cache.delete(key)
      const key=JSON.stringify([p.id,p.authenticated,plan.query,plan.sort,plan.page,plan.language])
      const hit=cache.get(key)
      if(hit&&daily(b)!==0){onReuse?.();return hit.rows.then(rows=>structuredClone(rows))}
      // Serialize cache misses. Check quota only when the transport is ready to start.
      const rows=(queues.get(p.id)??Promise.resolve()).then(()=>request(plan))
      queues.set(p.id,rows.then(()=>{},()=>{}))
      const entry={rows,expires:Infinity}
      cache.set(key,entry)
      return rows.then(result=>{
        entry.expires=clock()+p.cacheMs!
        return structuredClone(result)
      },err=>{cache.delete(key);throw err})
    }}
  }
  return {daily,status,tryReserve,search,
    model(b:Backend,m:ModelProvider):ModelProvider{return {infer(input,signal){
      signal.throwIfAborted()
      reserve(b)
      return m.infer(input,signal)
    }}}
  }
}
