import type {ModelProvider} from './ai.ts'
import type {Research} from './research.ts'
import type {Delivery} from './delivery.ts'
import type {Journal} from './collection.ts'
import type {Snapshot,Versions,Subscription} from './config.ts'
import type {Lead} from '../domain/brief.ts'
import {priorities} from '../domain/report.ts'
import {requireValid,flag} from '../domain/validation.ts'
import {plan,sourceKey,type Source,bindingDefaults} from '../domain/sources.ts'
import {queue,type WorkStore,type Digest} from './work.ts'
import {screen,officialBatch} from './screen.ts'

type Scan={rules:string,keys:string[],counts:Record<string,number>,matches?:Awaited<ReturnType<typeof screen>>}
const defaults={enabled:false,days:7,hours:24}
export function authorized(cfg:Snapshot,l:Lead){
  const source=cfg.sources.find(s=>s.id===l.sourceId)
  if(l.sourceId&&(!source?.enabled||source.credentialRef))return false
  if(l.origin!=='official')return l.origin==='selected'
  return !!(source?.official&&sourceKey(source)===l.sourceKey&&cfg.monitoring?.enabled&&
    plan(cfg).some(j=>j.id===source.id&&j.bindings.some(b=>b.topicId===l.topicId)))
}
type Action={action:string,id?:string,revision?:number,settings?:typeof defaults|Subscription & {enabled:boolean}}
export function automation(p:{versions:Versions,db:WorkStore,clock:()=>number,digest:Digest,model:ModelProvider,
  journal:Journal,studies:Research,templates:Source[],outbox:Delivery}){
  const q=queue(p.db,p.clock)
  function change(input:Action){
    const cfg=structuredClone(p.versions.get())
    requireValid(input.revision===cfg.revision,'版本冲突，请刷新')
    const id=input.id||''
    if(input.action==='recheck'){
      const records=p.studies.records()
      const item=records.find(t=>t.id===id)
      requireValid(item&&['published','unchanged'].includes(item.status)&&authorized(cfg,item.lead),'无法补查')
      requireValid(records.find(t=>t.reportId===item.reportId)?.id===id,'请使用最新任务')
      p.studies.enqueue({...item.lead,config:cfg.revision},'recheck-'+item.id)
      return
    }
    if(input.action==='testChannel')return p.outbox.test(id)
    if(input.action==='install'){
      for(const s of p.templates){
        if(cfg.sources.some(x=>x.endpoint===s.endpoint||x.id===s.id||x.name===s.name))continue
        cfg.sources.push(s)
        for(const t of cfg.topics.filter(t=>t.enabled))cfg.bindings.push({...bindingDefaults,sourceId:s.id,topicId:t.id})
      }
    }else if(input.action==='monitoring'){
      const v=input.settings as typeof defaults
      requireValid(Number.isInteger(v.days)&&v.days>=1&&v.days<=30&&Number.isInteger(v.hours)&&v.hours>=1&&v.hours<=720,'检查周期超出范围')
      cfg.monitoring={enabled:flag(v.enabled),days:v.days,hours:v.hours}
    }else if(input.action==='channel'){
      const c=p.outbox.state().channels.find(c=>c.id===id)
      const v=input.settings as Subscription & {enabled:boolean}
      requireValid(c&&(!flag(v.enabled)||c.ready),'通道未配置或未授权')
      cfg.delivery??={}
      if(!v.enabled)delete cfg.delivery[id]
      else{
        requireValid(Array.isArray(v.priorities)&&v.priorities.length&&v.priorities.every(x=>priorities.some(y=>x===y))
          &&Array.isArray(v.topics)&&v.topics.every(name=>cfg.topics.some(t=>t.name===name)),'通知过滤条件无效')
        cfg.delivery[id]={first:flag(v.first),updates:flag(v.updates),topics:v.topics,priorities:v.priorities,since:p.clock()}
      }
    }else throw Error('未知操作')
    cfg.revision++
    requireValid(p.versions.append(cfg,'监控与通知 · '+input.action+' '+id),'版本冲突，请刷新')
  }
  function rulesFor(cfg:Snapshot){return p.digest([cfg.topics,cfg.bindings,cfg.sources])}
  function completed(rules:string){
    return p.db.all('scan').filter(t=>t.status==='complete').map(t=>t.payload as Scan).filter(s=>s.rules===rules)
  }
  function findings(cfg:Snapshot){
    const index=new Map<string,Lead[]>()
    for(const scan of completed(rulesFor(cfg))){
      for(const {key,lead} of scan.matches||[]){
        const rows=index.get(key)??[]
        if(!rows.some(l=>l.topicId===lead.topicId))rows.push(lead)
        index.set(key,rows)
      }
    }
    return index
  }
  function state(){
    const cfg=p.versions.get()
    return {settings:cfg.monitoring||defaults,templates:p.templates.map(s=>s.publisher),priorities,...p.outbox.state(),
      scans:p.db.all('scan').slice(0,8).map(({payload,status,detail,at})=>{
        const {counts,matches}=payload as Scan
        const names=matches?.filter((m,i)=>matches.findIndex(x=>x.key===m.key)===i).map(m=>m.lead.name)
        return {counts,status,detail,at,names}
      })}
  }
  async function tick(){
    const cfg=p.versions.get(),policy=cfg.monitoring
    if(!policy?.enabled)return
    const records=p.studies.records()
    const seen=new Set<string>()
    for(const r of records){
      if(seen.has(r.reportId))continue
      seen.add(r.reportId)
      if(!['published','unchanged'].includes(r.status)||!authorized(cfg,r.lead)||p.clock()-r.at<policy.hours*3600000)continue
      p.studies.enqueue({...r.lead,config:cfg.revision},'recheck-'+r.id)
    }
    const rules=rulesFor(cfg)
    const done=new Set(completed(rules).flatMap(s=>s.keys))
    const batch=officialBatch(cfg,p.journal.evidence(),p.clock(),policy.days,done)
    if(!batch.length)return
    const keys=batch.map(b=>b.e.key),id='scan-'+p.digest([rules,keys])
    const counts:Record<string,number>=Object.create(null)
    for(const {id} of plan(cfg)){
      const s=cfg.sources.find(s=>s.id===id)!
      if(s.official&&!s.credentialRef&&p.journal.last(sourceKey(s))?.success)counts[s.publisher]=0
    }
    for(const {s} of batch)counts[s.publisher]=(counts[s.publisher]||0)+1
    const payload:Scan={rules,counts,keys}
    q.create('scan',id,payload)
    const lease=q.claim(p.db.get(id)!)
    if(!lease)return
    try{
      const matches=await screen(p.model,cfg,batch)
      lease.check()
      if(p.versions.get().revision!==cfg.revision){lease.finish('retry','配置已变更',payload,15000);return}
      const first=p.studies.enqueueFirst(matches)
      lease.finish('complete',first?'已选入 '+first.lead.name:matches.length?'匹配项已有调研任务':'无直接匹配',{...payload,matches})
    }catch(e){
      const detail=e instanceof Error&&/^(配额|未配置|筛选)/.test(e.message)?e.message:'筛选失败'
      lease.finish('retry',detail,payload,Math.min(3600000,300000*lease.attempt))
    }
  }
  return {change,state,tick,findings}
}
export type Automation=ReturnType<typeof automation>
