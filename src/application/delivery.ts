import {queue,type WorkStore,type Digest} from './work.ts'
import type {PublicationStore} from './publish.ts'
import type {Summary} from '../domain/report.ts'
import {requireValid} from '../domain/validation.ts'
import type {Research} from './research.ts'
import type {Versions,Subscription} from './config.ts'

export type Notice={title:string,body:string,url:string}
export interface Channel{
  id:string
  name:string
  external:boolean
  ready():boolean
  send(message:Notice):Promise<'sent'|'retry'|'unknown'|'failed'>
}
type Ticket={reportId?:string,revision?:string,channel:string,event:string,notice:Notice,since:number,topic:string,priority:string}
export function delivery(p:{db:WorkStore,digest:Digest,clock:()=>number,versions:Versions,channels:Channel[],
  readable:(r:Summary)=>Promise<boolean>,reports:PublicationStore,records:Research['records'],link:(r:Summary,external:boolean)=>string,home:(external:boolean)=>string}){
  const q=queue(p.db,p.clock)
  const subscription=(id:string)=>p.versions.get().delivery?.[id]
  function allowed(m:Ticket){
    const c=subscription(m.channel)
    return c&&c.since===m.since&&(m.event==='test'||(c.priorities.includes(m.priority)&&
      (!c.topics.length||c.topics.includes(m.topic))&&(m.event==='first'?c.first:c.updates)))
  }
  function schedule(){
    for(const t of p.records()){
      if(t.status!=='published'||!t.revision)continue
      const r=p.reports.get(t.reportId,t.revision)
      if(!r||r.sample)continue
      const message=p.reports.notice(r)
      if(!message)continue
      const event=p.reports.history(r.reportId).at(-1)?.revision===r.revision?'first':'update'
      for(const c of p.channels){
        const sub=subscription(c.id)
        if(!sub||Date.parse(r.generatedAt)<sub.since||c.external&&t.lead.baseline&&event==='first')continue
        const ticket:Ticket={reportId:r.reportId,revision:r.revision,channel:c.id,since:sub.since,event,priority:r.priority,topic:r.topic,
          notice:{...message,url:p.link(r,c.external)}}
        if(allowed(ticket))q.create('delivery',p.digest([r.reportId,r.revision,event,c.id]),ticket)
      }
    }
  }
  async function pump(){
    schedule()
    for(const task of p.db.all('delivery').reverse()){
      const lease=q.claim(task,30000)
      if(!lease)continue
      const m=task.payload as Ticket
      const c=p.channels.find(c=>c.id===m.channel)
      if(task.status==='running'){lease.finish('unknown','上次投递中断，送达未知');continue}
      if(!allowed(m)||!c?.ready()){lease.finish('blocked','通道配置变化或未授权');continue}
      let result:Awaited<ReturnType<Channel['send']>>
      if(c.external&&m.event!=='test'){
        const row=p.reports.get(m.reportId!,m.revision!)
        if(!row||m.notice.url!==p.link(row,true)){lease.finish('blocked','站点地址已变更');continue}
        if(!await p.readable(row).catch(()=>false)){
          lease.finish(lease.attempt<3?'retry':'failed','外部站点双文档不可读',m,60000*lease.attempt)
          continue
        }
        lease.check()
        if(!allowed(m)||!c.ready()){lease.finish('blocked','通道已停用');continue}
      }
      try{result=await c.send(m.notice)}catch{result='unknown'}
      if(result==='retry'&&lease.attempt<3)lease.finish('retry','临时失败',m,60000*lease.attempt)
      else lease.finish(result==='retry'?'failed':result)
    }
  }
  function test(id:string){
    const c=p.channels.find(c=>c.id===id),sub=subscription(id)
    requireValid(c&&c.ready()&&sub,'先配置并启用通道')
    q.create('delivery',p.digest([id,'test',p.clock()]),{channel:id,event:'test',since:sub.since,
      notice:{title:'Tech Radar 通道测试',body:'这是一次手动测试。',url:p.home(c.external)}})
  }
  function state(){
    return {channels:p.channels.map(c=>({id:c.id,name:c.name,external:c.external,ready:c.ready(),subscription:subscription(c.id)})),
      events:p.db.all('delivery').slice(0,20).map(({payload,at,status,attempt,detail})=>({...payload as Ticket,at,status,attempt,detail}))}
  }
  return {pump,state,test}
}
export type Delivery=ReturnType<typeof delivery>
