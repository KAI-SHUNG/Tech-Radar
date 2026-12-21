import {match,type Topic} from './topics.ts'
import {sourceKey,type Config} from './sources.ts'
import {legacyRelevant} from './relevance.ts'

export type Verdict={verdict:'relevant'|'unrelated'|'uncertain'|'unavailable',reason:string}
export type Signal={title:string,url:string,text:string,published?:string,author?:string,discussion?:string,owner?:string,product?:string,event?:string,tags?:string[],license?:string,review?:Verdict}
type Input=Signal & {key:string,observed:number,seen:number,rank:number,baseline:boolean,
  run:{key?:string,topicId?:string,sourceId?:string,query?:string,label:string,revision:number,term?:string,sort?:string,page?:number,field?:string,contextId?:string,intent?:string}}
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s\p{P}]+/gu,' ').trim()
function identity(e:Signal){
  const url=new URL(e.url)
  const [owner,product,...rest]=url.pathname.split('/').filter(Boolean)
  if(url.hostname==='github.com'&&owner&&product&&!rest.length)return 'repo:'+owner.toLowerCase()+'/'+product.toLowerCase()
  if(e.owner&&e.product)return JSON.stringify([norm(e.owner),norm(e.product),norm(e.event||e.title)])
  return 'event:'+norm(e.title.replace(/^(转载|转发|repost)[:： ]+/i,''))
}
type Reason={topic:string,keyword:string,weight:number,detail:string}
type Finding={topicId?:string,sourceKey?:string,name:string,reason:string}
export function rank(cfg:Config,items:Input[],findings?:ReadonlyMap<string,readonly Finding[]>){
  const groups=new Map<string,{evidence:Input[],matches:Map<string,Reason>}>()
  const latest=new Set<string>()
  for(const e of items){
    const current=JSON.stringify([e.run.key,e.run.sourceId||e.run.topicId,e.run.query,e.url,e.event])
    if(latest.has(current))continue
    latest.add(current)
    const src=cfg.sources.find(s=>s.id===e.run.sourceId)
    if(e.run.sourceId&&(!src?.enabled||sourceKey(src)!==e.run.key))continue
    const found=src&&!src.credentialRef?findings?.get(e.key):undefined
    const semantic=found?.filter(f=>f.sourceKey===e.run.key)??[]
    const id=identity(e)
    const group=groups.get(id)||{evidence:[] as Input[],matches:new Map<string,Reason>()}
    const quick=e.run.topicId==='quick'
    const scope=e.run.contextId?cfg.topics.find(t=>t.id===e.run.contextId&&t.enabled):undefined
    if(e.run.contextId&&!scope)continue
    if(e.review&&e.review.verdict!=='relevant')continue
    if(!src&&!e.review&&e.event!=='repository'&&!legacyRelevant(e,e.run.term||'',cfg.topics))continue
    const topics:Pick<Topic,'id'|'name'|'enabled'|'weight'|'includeAny'|'aliases'|'excludeAny'>[]=quick?
      [{id:'quick',name:'手动 · '+e.run.term,enabled:true,weight:scope?.weight??1,includeAny:[e.run.term!],aliases:[],excludeAny:scope?.excludeAny??[]}]:cfg.topics
    let relevant=false
    for(const t of topics){
      if(!t.enabled)continue
      const binding=cfg.bindings.find(b=>b.topicId===t.id&&b.sourceId===src?.id&&b.enabled)
      if(src?!binding:t.id!==e.run.topicId)continue
      const result=match(t,e.title+' '+e.text)
      if(result.excluded)continue
      const indirect=!src&&e.run.term&&[...t.includeAny,...t.aliases].includes(e.run.term)
      const finding=semantic.find(f=>f.topicId===t.id)
      const keyword=result.hit||(finding?(src?.official?'公告语义匹配':'公开来源语义匹配'):'')||(indirect&&e.review?.verdict==='relevant'?'语义相关 · '+e.run.term:
        indirect&&e.run.field==='readme'?'README 检索 · '+e.run.term:
        indirect&&e.run.field==='capability'?'能力关联 · 待核查':'')
      if(!keyword)continue
      relevant=true
      const weight=t.weight*(binding?.weight??1)
      if(weight>(group.matches.get(t.name)?.weight??-1))group.matches.set(t.name,{topic:t.name,keyword,weight,detail:finding?.reason||'订阅权重 '+weight})
    }
    if(!relevant)continue
    const primary=semantic[0]
    group.evidence.push(primary?{...e,product:primary.name,review:{verdict:'relevant',reason:primary.reason}}:e)
    groups.set(id,group)
  }
  return [...groups].map(([id,g])=>{
    const matches=[...g.matches.values()].sort((a,b)=>b.weight-a.weight)
    g.evidence.sort((a,b)=>a.rank-b.rank)
    const primary=g.evidence[0]
    const repo=g.evidence.find(e=>e.event==='repository')
    const reproduction=repo?(repo.license?'已有实现 · 许可标识 '+repo.license+'，先评估复用':'已有仓库 · 许可未确认，先核查授权'):'待核查实现与用户需求'
    return {id,title:primary.title,url:primary.url,summary:primary.text.slice(0,250),
      reproduction,matches,
      evidence:g.evidence.map(({text,tags,run:{key,...run},...e})=>({...e,run}))}
  }).sort((a,b)=>b.matches[0].weight-a.matches[0].weight||a.evidence[0].rank-b.evidence[0].rank)
}
export type Candidate=ReturnType<typeof rank>[number]
