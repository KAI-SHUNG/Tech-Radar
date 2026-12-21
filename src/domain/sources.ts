import {flag,label,positive,requireValid} from './validation.ts'
import type {Topic} from './topics.ts'

export const adapters={page:'公告页',feed:'RSS / Atom',channel:'官方频道',repository:'代码仓库',community:'社区入口',
  hn:'Hacker News 列表',trending:'GitHub Trending',newRepos:'GitHub 新仓库',models:'Hugging Face 模型',posts:'X 用户时间线（需授权）'}
export const sourceDefaults={name:'',publisher:'',category:'公告',official:false,adapter:'page',endpoint:'',pollMinutes:15,enabled:true,credentialRef:''}
export const bindingDefaults={enabled:true,weight:1}
export type Source=typeof sourceDefaults & {id:string}
export function sourceKey(s:Source){
  return JSON.stringify([s.id,s.adapter,s.endpoint,s.credentialRef])
}
export type Binding=typeof bindingDefaults & {topicId:string,sourceId:string}
export type Config={topics:Topic[],sources:Source[],bindings:Binding[]}
export function source(id:string,s:Omit<Source,'id'>,refs:string[]):Source{
  requireValid(Object.hasOwn(adapters,s.adapter),'不支持此来源类型')
  const endpoint=label(s.endpoint,'地址')
  if(s.adapter!=='channel'||!/^@?[\w.-]+$/.test(endpoint)){
    requireValid(/^https:\/\//i.test(endpoint)&&URL.canParse(endpoint),'请输入 HTTPS 地址或频道 ID')
    const u=new URL(endpoint)
    requireValid(!u.username&&!u.password&&!u.search&&!u.hash&&!/[?@#\\]/.test(endpoint),'请使用不含凭据、参数和片段的公开地址')
    requireValid(u.hostname.includes('.')&&!u.hostname.endsWith('.local')&&!u.hostname.endsWith('.localhost')&&!/^[\d.]+$/.test(u.hostname),'仅支持公开域名')
  }
  requireValid(s.credentialRef===''||refs.includes(s.credentialRef),'未知认证引用')
  return {id,name:label(s.name,'来源名称'),publisher:label(s.publisher,'发布方'),category:label(s.category,'类别'),
    adapter:s.adapter,endpoint,official:flag(s.official),pollMinutes:positive(s.pollMinutes,true),
    enabled:flag(s.enabled),credentialRef:s.credentialRef}
}
export function replaceBindings(config:Config,kind:string,id:string,links:Binding[]){
  const byTopic=kind==='topics'
  const own=byTopic?'topicId':'sourceId',other=byTopic?'sourceId':'topicId'
  const choices=byTopic?config.sources:config.topics
  const kept=config.bindings.filter(b=>b[own]!==id)
  const used=new Set<string>()
  for(const b of links){
    const ref=b[other]
    requireValid(choices.some(c=>c.id===ref)&&!used.has(ref),'订阅重复或关联对象不存在')
    used.add(ref)
    kept.push({topicId:byTopic?id:ref,sourceId:byTopic?ref:id,enabled:flag(b.enabled),weight:positive(b.weight)})
  }
  config.bindings=kept
}
export function plan(config:Config){
  const topics=new Set(config.topics.filter(t=>t.enabled).map(t=>t.id))
  return config.sources.flatMap(s=>{
    const active=config.bindings.filter(b=>b.sourceId===s.id&&b.enabled&&topics.has(b.topicId))
    return s.enabled&&active.length?[{id:s.id,endpoint:s.endpoint,everyMinutes:s.pollMinutes,bindings:active}]:[]
  })
}
