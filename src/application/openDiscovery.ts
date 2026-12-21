import type {Versions,Snapshot} from './config.ts'
import type {Collection} from './collection.ts'
import type {ModelProvider} from './ai.ts'
import type {Digest,WorkStore} from './work.ts'
import {publicBatch,screen} from './screen.ts'
import {requireValid} from '../domain/validation.ts'

type Scan={rules:string,keys:string[],matches:Awaited<ReturnType<typeof screen>>,model:string}
export type OpenDiscovery=ReturnType<typeof openDiscovery>

// Manual semantic screening has no study queue or notification capability.
export function openDiscovery(versions:Versions,collection:Collection,model:ModelProvider,name:string,db:WorkStore,digest:Digest,clock=Date.now){
  const rules=(cfg:Snapshot)=>digest(['open-v1',name,cfg.topics,cfg.bindings,cfg.sources,cfg.monitoring?.days])
  function records(key:string){
    return db.all('open-scan').map(t=>t.payload as Scan).filter(r=>r.rules===key)
  }
  function findings(cfg:Snapshot){
    return records(rules(cfg)).flatMap(s=>s.matches)
  }
  async function scan(contextId?:string,sourceId?:string){
    const cfg=versions.get(),key=rules(cfg)
    requireValid(!contextId||cfg.topics.some(t=>t.enabled&&t.id===contextId),'所选主题不可用')
    const streams=collection.streams().filter(s=>!sourceId||s.source.id===sourceId)
    const issues=streams.filter(s=>s.last.state==='失败'||s.last.state==='限流').map(s=>s.source.name+' 当前不可用，跳过旧快照')
    const fresh=streams.filter(s=>s.last.state!=='失败'&&s.last.state!=='限流')
    const previous=records(key)
    const done=new Set(previous.flatMap(s=>s.keys))
    const rows=fresh.map(s=>publicBatch(cfg,s.entries,clock(),cfg.monitoring?.days??7,false,contextId))
    // Round robin avoids letting a single high-volume feed take the full batch.
    const pool=rows.flatMap(list=>list.map((row,i)=>({row,i}))).sort((a,b)=>a.i-b.i)
    const seen=new Set<string>()
    const available=pool.flatMap(({row})=>{
      if(seen.has(row.e.key))return []
      seen.add(row.e.key)
      return [row]
    })
    const index=(row:typeof available[number])=>digest([row.e.key,row.topics])
    const remaining=available.filter(row=>!done.has(index(row)))
    const batch=remaining.slice(0,60)
    const keys=batch.map(index)
    if(batch.length){
      const matches=await screen(model,cfg,batch,true).catch(()=>{
        throw Error('开放筛选未完成，请检查模型、额度或响应格式。本批未记为已审。')
      })
      requireValid(versions.get().revision===cfg.revision,'配置已变化，请重新筛选')
      const payload:Scan={rules:key,keys,matches,model:name}
      db.save({id:'open-'+digest([key,keys]),kind:'open-scan',version:1,status:'complete',attempt:1,at:clock(),next:0,payload,detail:name})
    }
    if(!available.length)issues.push('没有合适的公开条目，请先关联来源并立即检查，或调整回看范围')
    const hits=new Set(findings(cfg).filter(m=>seen.has(m.key)&&(!contextId||m.lead.topicId===contextId)).map(m=>m.key))
    return {hits:[...hits],issues,scanned:batch.length,remaining:remaining.length-batch.length,available:available.length}
  }
  return {scan,findings}
}
