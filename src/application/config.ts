import {topic,topicDefaults,topicPreview,type Topic} from '../domain/topics.ts'
import {requireValid} from '../domain/validation.ts'
import {source,sourceDefaults,bindingDefaults,adapters,replaceBindings,plan,type Source,type Config,type Binding} from '../domain/sources.ts'

export type Subscription={since:number,first:boolean,updates:boolean,priorities:string[],topics:string[]}
export type Snapshot=Config & {revision:number,limits?:Record<string,number>,
  monitoring?:{enabled:boolean,days:number,hours:number},delivery?:Record<string,Subscription>}
export type Health={ok:boolean,address:string,entry:string,error:string,checked:string,mode:string,lastSuccess?:string}
export type ConnectionTest=(s:Source)=>Health|Promise<Health>
export interface Versions{
  get(revision?:number):Snapshot
  history():{revision:number,note:string}[]
  append(snapshot:Snapshot,note:string):boolean
  health(s:Source):Health|undefined
  record(s:Source,result:Health):void
}
type Edit={revision:number,action:string,item:Topic|Source,samples:string[],kind:string,target?:number,links?:Binding[]}

function impact(snapshot:Snapshot){
  const jobs=plan(snapshot)
  const warnings=snapshot.topics.filter(t=>t.enabled&&!t.search.enabled&&!jobs.some(j=>j.bindings.some(b=>b.topicId===t.id)))
  return [
    ...jobs.map(job=>{
      const s=snapshot.sources.find(s=>s.id===job.id)!
      const names=job.bindings.map(b=>snapshot.topics.find(t=>t.id===b.topicId)!.name)
      return s.name+' · 每 '+job.everyMinutes+' 分钟一次 → '+names.join('、')
    }),
    ...warnings.map(t=>'无有效发现路径 · '+t.name)
  ]
}
export function configuration(store:Versions,examples:string[],probe:ConnectionTest,refs:string[]=[],openTopic?:typeof topicDefaults,catalog:Omit<Source,'id'>[]=[]){
  function state(){
    const current=store.get()
    const health=Object.fromEntries(current.sources.map(s=>[s.id,store.health(s)]))
    return {current,health,history:store.history(),catalog,defaults:{topics:topicDefaults,openTopic,sources:sourceDefaults,binding:bindingDefaults},
      examples,adapters,refs,impact:impact(current)}
  }
  function save(next:Snapshot,note:string){
    requireValid(store.append(next,note),'版本冲突，请刷新')
    return state()
  }
  function change(edit:Edit){
    const current=store.get()
    requireValid(edit.revision===current.revision,'版本冲突，请刷新后合并修改。最新变更 · '+store.history()[0].note)
    const {item,action,kind}=edit
    if(action==='rollback'){
      requireValid(typeof edit.target==='number'&&Number.isInteger(edit.target)&&edit.target>0&&edit.target<current.revision,'回滚目标无效')
      const prior=store.get(edit.target)
      for(const s of prior.sources)source(s.id,s,refs)
      return save({...prior,delivery:current.delivery,monitoring:current.monitoring,revision:current.revision+1},'回滚至 v'+edit.target)
    }
    requireValid(kind==='topics'||kind==='sources','不支持的配置')
    requireValid(['preview','apply','delete','test'].includes(action),'不支持的操作')
    const next=structuredClone(current)
    next.revision++
    const id=item.id||crypto.randomUUID()
    const old=current[kind].find(t=>t.id===id)
    requireValid(!item.id||old,'配置项不存在')
    const updated=action==='delete'?undefined:kind==='topics'?topic(id,item as Topic):source(id,item as Source,refs)
    if(action==='test'){
      requireValid(updated&&'endpoint' in updated,'只能测试来源')
      return Promise.resolve(probe(updated)).then(result=>{
        result.lastSuccess=result.ok?result.checked:store.health(updated)?.lastSuccess
        if(old)store.record(updated,result)
        return {result}
      })
    }
    requireValid(old||updated,'配置项不存在')
    const entries:(Topic|Source)[]=next[kind]
    if(old)entries.splice(entries.findIndex(t=>t.id===id),1)
    if(updated){
      requireValid(!entries.some(t=>t.name===updated.name),'名称重复')
      entries.unshift(updated)
    }
    if(!updated||edit.links)replaceBindings(next,kind,id,updated?edit.links!:[])
    const note=(updated?old?'修改':'新增':'删除')+(kind==='topics'?'主题':'来源')+' · '+(updated??old)!.name
    const samples=edit.samples
    requireValid(Array.isArray(samples)&&samples.length<=50&&samples.every(s=>typeof s==='string'),'样本格式错误')
    const preview={note,impact:impact(next),
      before:old&&'search' in old?topicPreview(old,samples):undefined,
      after:updated&&'search' in updated?topicPreview(updated,samples):undefined}
    if(action==='preview')return preview
    return {...save(next,note),preview}
  }
  return {state,change}
}
export type Configuration=ReturnType<typeof configuration>
