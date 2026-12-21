import type {SearchProvider,RequestPlan} from '../application/searchPorts.ts'
import {UpstreamError,type Entry} from '../application/collection.ts'

async function json(call:typeof fetch,url:string,init:RequestInit){
  const response=await call(url,{...init,signal:AbortSignal.timeout(18000),redirect:'error'})
  if(!response.ok){
    const limited=response.status===429||response.status===403&&response.headers.get('x-ratelimit-remaining')==='0'
    throw new UpstreamError('HTTP '+response.status,limited?Math.max(60000,Number(response.headers.get('retry-after'))*1000||0):0)
  }
  return await response.json()
}
function valid(entry:Entry){
  if(typeof entry.title!=='string'||!entry.title.trim()||typeof entry.text!=='string'||!URL.canParse(entry.url))return false
  const u=new URL(entry.url)
  return !u.username&&!u.password&&['https:','http:'].includes(u.protocol)
}
export function deepseek(key:()=>string,call=fetch):SearchProvider{
  return {
    id:'deepseek',name:'DeepSeek Search',requiresReview:true,ready:()=>!!key(),
    plans(input){
      return input.languages.map(language=>({
        language,query:[...new Set([input.term,input.context?.[language.startsWith('zh')?'zh':'en']].filter(Boolean)),
          ...input.exclude.map(t=>'-"'+t.replaceAll('"','')+'"'),'lang:'+language].join(' '),
        sort:'相关性',page:1
      }))
    },
    async search(plan){
      const token=key()
      if(!token)throw new UpstreamError('缺少 DEEPSEEK_API_KEY')
      const data=await json(call,'https://api.deepseek.com/v1/tools/search',{method:'POST',
        headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        body:JSON.stringify({query:plan.query,count:20,need_content:false})})
      if(!Array.isArray(data.results))throw new UpstreamError('搜索响应格式异常')
      return data.results.map((r:Record<string,string>)=>({title:r.title,url:r.url,text:r.summary||r.snippet||'',published:r.date})).filter(valid)
    }
  }
}
function seconds(value:string|null){
  return value&&/^\d+$/.test(value)?Number(value)*1000:0
}

export const repositoryEndpoint='https://api.github.com/search/repositories'
export function github(token:()=>string,call=fetch,clock=Date.now):SearchProvider{
  let next=0,failures=0
  async function repositories(url:string,headers:Record<string,string>){
    if(next>clock())throw new UpstreamError('上游限流中',next-clock())
    const response=await call(url,{headers,signal:AbortSignal.timeout(18000),redirect:'error'})
    const now=clock()
    const empty=response.headers.get('x-ratelimit-remaining')==='0'
    const reset=empty?seconds(response.headers.get('x-ratelimit-reset')):0
    const retry=seconds(response.headers.get('retry-after'))
    if(response.ok){
      failures=0
      next=empty?(reset>now?reset:now+60000):0
      return await response.json()
    }
    const secondary=response.status===403&&/secondary rate limit|abuse detection|rate limit exceeded/i.test(await response.text())
    if(response.status===429||response.status===403&&(empty||retry||secondary)){
      const fallback=60000*2**Math.min(failures++,5)
      next=Math.max(reset,now+retry)
      if(next<=now)next=now+fallback
      throw new UpstreamError('上游限流 HTTP '+response.status,next-now)
    }
    throw new UpstreamError(response.status===401?'认证失败，请检查凭据':'HTTP '+response.status)
  }
  return {
    id:'github',name:'GitHub',endpoint:repositoryEndpoint,get perMinute(){return token()?24:8},get authenticated(){return !!token()},
    cacheMs:60000,resetAt:()=>next,ready:()=>true,
    plans({term,after,intent}){
      const q='"'+term.replaceAll('"','')+'"'
      const plan=(query:string,sort:string,page=1):RequestPlan=>({query,sort,page,language:'*'})
      const subject=intent?q+' "'+intent.replaceAll('"','')+'"':q
      return [plan(q+' in:description','stars'),{...plan(subject+' in:readme','best-match'),field:'readme'},
        plan(q+' in:name,description,readme created:>='+after,'updated'),plan(q+' in:description','stars',2)]
    },
    expand(term,entries){
      const counts=new Map<string,number>()
      for(const e of entries.slice(0,15))for(const tag of e.tags||[]){
        if(/^[a-z0-9]+(-[a-z0-9]+)+$/.test(tag)&&!tag.includes(term.toLowerCase()))
          counts.set(tag,(counts.get(tag)||0)+1)
      }
      const tags=[...counts].filter(([,count])=>count>=2).sort((a,b)=>b[1]-a[1]).slice(0,2)
      return tags.length===2?{query:tags.map(([tag])=>'topic:'+tag).join(' '),field:'capability',language:'*',page:1,sort:'updated'}:undefined
    },
    async search(plan){
      const params=new URLSearchParams({q:plan.query,page:String(plan.page),per_page:'50',order:'desc'})
      if(plan.sort!=='best-match')params.set('sort',plan.sort)
      const headers:Record<string,string>={Accept:'application/vnd.github+json','User-Agent':'Tech-Radar'}
      const credential=token()
      if(credential)headers.Authorization='Bearer '+credential
      const data=await repositories(repositoryEndpoint+'?'+params,headers)
      if(!Array.isArray(data.items))throw new UpstreamError('仓库响应格式异常')
      return data.items.filter((r:{private?:boolean})=>!r.private).map((r:{full_name:string,html_url:string,description?:string,created_at:string,topics?:string[],license?:{spdx_id:string}})=>{
        const [owner,product]=r.full_name.split('/')
        return {title:r.full_name,url:r.html_url,text:r.description||'',published:r.created_at,owner,product,event:'repository',
          tags:r.topics,license:r.license?.spdx_id==='NOASSERTION'?undefined:r.license?.spdx_id}
      }).filter(valid)
    }
  }
}
