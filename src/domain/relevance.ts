import type {Topic} from './topics.ts'

export type SearchContext={zh:string,en:string}
export const generalContext:SearchContext={zh:'科技产品',en:'technology product'}

// Only used for older web evidence without a semantic verdict. The query itself
// cannot supply the corroborating evidence required for a one-word name.
const tech=/智能体|大模型|开源|软件|开发者|人工智能|芯片|机器人|计算机|编程|算法|桌面控制|实时语音|\b(?:software|hardware|robotics|developer|sdk|api|open.source|artificial intelligence|machine learning|desktop agent|computer use|language model|voice agent|computer control|ai agent|ai assistant)\b/i
export function legacyRelevant(e:{title:string,text:string},term:string,topics:Topic[]){
  const text=(e.title+' '+e.text).normalize('NFKC').toLowerCase()
  const query=term.normalize('NFKC').toLowerCase()
  const rest=text.replaceAll(query,' ')
  return tech.test(rest)||topics.some(t=>t.enabled&&[...t.includeAny,...t.aliases].some(k=>rest.includes(k.toLowerCase())))||
    (tech.test(query)&&text.includes(query))
}
export function searchContext(topic?:Topic){
  if(!topic)return generalContext
  const words=[...topic.includeAny,...topic.aliases]
  return {zh:words.find(x=>/\p{Script=Han}/u.test(x))||topic.name,
    en:words.find(x=>/[a-z]/i.test(x)&&!(/\p{Script=Han}/u.test(x)))||topic.name}
}
