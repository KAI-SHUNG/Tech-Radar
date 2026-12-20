import type {Backend,SearchJournal} from './discovery.ts'
import type {Versions} from './config.ts'
import type {ModelProvider} from './ai.ts'
import {requireValid} from '../domain/validation.ts'

export function budget(store:Versions,journal:SearchJournal,clock=Date.now){
  function reserve({provider:p,daily}:Backend,headroom=0){
    const now=clock()
    const limit=Math.max(0,Math.min(daily,store.get().limits?.[p.id]??daily)-headroom)
    requireValid(p.ready(),'未配置服务凭据')
    requireValid(limit&&journal.availableAt(p.id)<=now&&
      (!p.perMinute||journal.reserve(p.id+':minute',String(Math.floor(now/60000)),p.perMinute))&&
      journal.reserve(p.id,new Date(now).toISOString().slice(0,10),limit),'配额不足或服务限流')
  }
  return {
    search(b:Backend,headroom=0){return {...b.provider,search(request:Parameters<typeof b.provider.search>[0]){
      reserve(b,headroom)
      return b.provider.search(request)
    }}},
    model(b:Backend,m:ModelProvider):ModelProvider{return {infer(input,signal){
      signal.throwIfAborted()
      reserve(b)
      return m.infer(input,signal)
    }}}
  }
}
