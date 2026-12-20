import type {ModelProvider} from './ai.ts'
import {publish,type PublicationStore,type CheckMount} from './publish.ts'
import {queue,type WorkStore,type Digest} from './work.ts'
import {compose,reportSchema,reportInstruction,type Lead,type Dossier} from '../domain/brief.ts'
import {axes} from '../domain/rubric.ts'
import {requireValid} from '../domain/validation.ts'

export type Gather=(lead:Lead,check:()=>void)=>Promise<Omit<Dossier,'model'>>
export type ResearchPorts={db:WorkStore,reports:PublicationStore,probe:CheckMount,clock:()=>number,digest:Digest,
  gather:Gather,model:ModelProvider,name:string,authorize:(lead:Lead)=>boolean}
type RecordData={lead:Lead,reportId:string,dossier?:Dossier,fingerprint?:string,revision?:string,answer?:unknown}
export function research(p:ResearchPorts){
  const q=queue(p.db,p.clock)
  const controllers=new Map<string,AbortController>()
  function schedule(lead:Lead,trigger:string){
    const reportId='live-'+p.digest(lead.url)
    const id='study-'+p.digest([reportId,trigger])
    return {id,created:q.create('study',id,{lead,reportId})}
  }
  function enqueue(lead:Lead,trigger:string){return schedule(lead,trigger).id}
  function enqueueFirst(items:{lead:Lead,key:string}[]){
    return items.find(item=>schedule(item.lead,item.key).created)
  }
  function cancel(id:string,retry=false){
    const task=p.db.get(id)
    requireValid(task?.kind==='study'&&(retry?['failed','cancelled','blocked']:['running','queued','retry']).includes(task.status),'任务状态已变化')
    if(q.update(task,{status:retry?'queued':'cancelled',next:0,detail:''}))controllers.get(id)?.abort()
  }
  function records(){
    return p.db.all('study').map(t=>{
      const {lead,reportId,revision,dossier}=t.payload as RecordData
      return {id:t.id,at:t.at,attempt:t.attempt,status:t.status,detail:t.detail,lead,reportId,revision,
        materials:dossier?.sources.length,queries:dossier?.queries}
    })
  }
  async function run(id:string){
    const task=p.db.get(id)
    if(task?.kind!=='study')return
    const lease=q.claim(task,240000)
    if(!lease)return
    const data=task.payload as RecordData
    const {lead,reportId}=data
    const controller=new AbortController()
    controllers.set(id,controller)
    const check=()=>{
      lease.check()
      requireValid(p.authorize(lead),'调研授权已失效')
    }
    try{
      check()
      const revision='r-'+id.slice(6)
      if(p.reports.get(reportId,revision)){
        lease.finish('published','已确认历史发布',{...data,revision})
        return
      }
      const dossier={...await p.gather(lead,check),model:p.name}
      check()
      // Search snippets and result order fluctuate. Reissue only for source or demo changes.
      const root=dossier.sources[0]
      const fingerprint=p.digest([lead.title,lead.text,root.url,root.text.replace(/\s+/g,' ').trim(),
        dossier.sources.filter(s=>s.kind==='演示入口').map(s=>s.url).sort()])
      const previous=p.db.all('study').sort((a,b)=>b.at-a.at).find(t=>t.status==='published'&&(t.payload as RecordData).reportId===reportId)?.payload as RecordData|undefined
      if(previous?.dossier?.sources[0].checked&&!root.checked)throw Error('证据原页暂不可读，保留上一版')
      if(previous?.fingerprint===fingerprint){
        lease.finish('unchanged','证据无变化',{...data,revision:previous.revision,fingerprint})
        return
      }
      const answer=await p.model.infer({instruction:reportInstruction,text:JSON.stringify({rubric:axes,lead,
        sources:dossier.sources.map((s,i)=>({n:i+1,...s})),gaps:dossier.gaps}),schema:reportSchema},
        AbortSignal.any([controller.signal,AbortSignal.timeout(90000)]))
      check()
      const pair=compose(dossier,answer,reportId,revision,p.clock())
      await publish(p.reports,p.probe,pair,check)
      lease.finish('published','双文档可读',{lead,reportId,revision,dossier,fingerprint,answer})
    }catch(e){
      if(controller.signal.aborted||p.db.get(id)?.status!=='running')return
      const message=e instanceof Error&&/^(调研|配额|模型|证据|报告|未配置|缺少|分数|维度|增速|引用|摘要)/.test(e.message)?e.message:'生成或挂载校验失败'
      try{lease.finish(/^(调研|配额|未配置)/.test(message)?'blocked':'failed',message)}catch{/* superseded lease */}
    }finally{if(controllers.get(id)===controller)controllers.delete(id)}
  }
  let running=false
  async function pump(){
    if(running)return
    running=true
    try{
      for(const job of p.db.all('study').reverse())if(['queued','retry','running'].includes(job.status)&&job.next<=p.clock())await run(job.id)
    }finally{running=false}
  }
  return {enqueue,enqueueFirst,cancel,records,pump,run}
}
export type Research=ReturnType<typeof research>
