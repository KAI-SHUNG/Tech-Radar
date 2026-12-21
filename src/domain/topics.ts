import {flag,label,positive,requireValid} from './validation.ts'

export const topicDefaults={
  name:'',description:'',includeAny:[] as string[],aliases:[] as string[],excludeAny:[] as string[],
  languages:['zh','en'],weight:1,enabled:true,search:{enabled:true,everyMinutes:60,providerId:'web'}
}
export type Topic=typeof topicDefaults & {id:string}

function words(items:string[]){
  requireValid(Array.isArray(items)&&items.length<=100,'词表无效或超过 100 项')
  return [...new Set(items.map(x=>label(x,'词条')))]
}
export function languageCodes(items:string[]){
  const languages=[...new Set(words(items).map(l=>l.toLowerCase()))]
  requireValid(languages.length && languages.every(v=>/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(v)),'请填写语言代码，例如 zh、en')
  return languages
}
export function topic(id:string,t:Topic):Topic{
  const includeAny=words(t.includeAny), languages=languageCodes(t.languages)
  requireValid(includeAny.length||!t.search?.enabled,'主动搜索至少填写一个关键词。只订阅公告时可关闭主动搜索。')
  requireValid(includeAny.length||t.description?.trim(),'无关键词时请填写关注说明')
  return {id,name:label(t.name,'主题名称'),description:label(t.description,'说明',true),
    includeAny,languages,aliases:words(t.aliases),excludeAny:words(t.excludeAny),
    enabled:flag(t.enabled),weight:positive(t.weight),search:{enabled:flag(t.search?.enabled),
    everyMinutes:positive(t.search?.everyMinutes,true),providerId:topicDefaults.search.providerId}}
}
const normalize=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/\s+/g,' ').trim()
export function match(t:Pick<Topic,'includeAny'|'aliases'|'excludeAny'>,sample:string){
  const content=normalize(sample)
  const find=(term:string)=>content.includes(normalize(term))
  return {excluded:t.excludeAny.find(find),hit:[...t.includeAny,...t.aliases].find(find)}
}
export function topicPreview(t:Topic,samples:string[]){
  const terms=[...new Set([...t.includeAny,...t.aliases])]
  const queries=t.enabled&&t.search.enabled?t.languages.map(language=>({language,terms,exclude:t.excludeAny,everyMinutes:t.search.everyMinutes})):[]
  const reasons=samples.map(sample=>{
    const {excluded,hit}=match(t,sample)
    return !t.enabled?'已暂停':excluded?'排除 · '+excluded:hit?'命中 · '+hit:!terms.length?'待官方公告语义筛选':'未命中'
  })
  return {queries,reasons}
}
