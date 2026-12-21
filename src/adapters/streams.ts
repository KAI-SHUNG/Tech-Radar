import type {Reader} from '../application/collection.ts'
import {load} from 'cheerio'
import {UpstreamError,type Entry,type SourceAdapter} from '../application/collection.ts'
import type {SearchProvider} from '../application/searchPorts.ts'

function httpLink(href:string|undefined,base:string){
  if(!href||!URL.canParse(href,base))return
  const url=new URL(href,base)
  if(/^https?:$/.test(url.protocol)&&!url.username&&!url.password)return url.href
}

function listing(body:string,address:string,hn:boolean):Entry[]{
  const $=load(body)
  const rows=$(hn?'tr.athing':'article.Box-row')
  const entries:Entry[]=[]
  for(const el of rows.toArray()){
    const row=$(el),a=row.find(hn?'.titleline > a':'h2 a').first()
    const url=httpLink(a.attr('href'),address)
    const title=a.text().trim()
    if(!title||!url)continue
    if(hn){
      const meta=row.next(),event=row.attr('id')
      if(!event||!/^\d+$/.test(event))continue
      const stamp=meta.find('.age').attr('title')?.split(' ')[0]
      const date=stamp?Date.parse(stamp.replace(/Z?$/,'Z')):NaN
      const author=meta.find('.hnuser, a[href^="user?id="]').first().text()
      entries.push({title,url,event,author,discussion:new URL('item?id='+event,address).href,
        published:Number.isFinite(date)?new Date(date).toISOString():undefined,text:title})
    }else{
      const [owner,product]=new URL(url).pathname.split('/').slice(1)
      if(owner&&product)entries.push({title:owner+'/'+product,url,owner,product,event:'repository',text:row.find('p').first().text().trim()})
    }
  }
  if(!entries.length)throw new UpstreamError('未识别项目列表，请检查地址或页面格式')
  return entries
}
function models(body:string,address:string):Entry[]{
  const rows=JSON.parse(body)
  if(!Array.isArray(rows))throw new UpstreamError('未识别模型列表')
  return rows.flatMap(r=>{
    if(r.private||typeof r.id!=='string'||!/^[-.\w]+(?:\/[-.\w]+)?$/.test(r.id)||r.id.split('/').some((s:string)=>/^\.{1,2}$/.test(s)))return []
    return [{title:r.id,url:new URL('/'+r.id,address).href,text:[r.pipeline_tag,...(Array.isArray(r.tags)?r.tags:[])].filter(Boolean).join(' '),
      event:r.id,published:Number.isFinite(Date.parse(r.createdAt))?new Date(r.createdAt).toISOString():undefined}]
  })
}
function posts(body:string):Entry[]{
  const result=JSON.parse(body)
  if(!Array.isArray(result.data)&&result.meta?.result_count!==0)throw new UpstreamError('未获得公开帖子，请检查访问权限')
  return (result.data||[]).flatMap((p:{id:string,text:string,created_at?:string,author_id?:string})=>
    /^\d+$/.test(p.id)&&typeof p.text==='string'?[{title:p.text.slice(0,150),text:p.text,event:p.id,
      url:'https://x.com/i/status/'+p.id,author:p.author_id,published:p.created_at}]:[])
}

export function streamAdapter(base:SourceAdapter,read:Reader,
  secret:(name:string)=>{host:string,token:string},repos:SearchProvider,clock=Date.now):SourceAdapter{
  return async(s,cursor)=>{
    if(s.adapter==='newRepos'){
      if(s.endpoint!==repos.endpoint||s.credentialRef)throw new UpstreamError('新仓库使用 GitHub 搜索服务及其专用凭据')
      const query='created:>='+new Date(clock()-86400000).toISOString().slice(0,19)+'Z'
      const entries=await repos.search({query,language:'*',sort:'updated',page:1})
      return {address:s.endpoint+' · '+query+' · updated · 第 1 页',entries}
    }
    if(!['hn','trending','models','posts'].includes(s.adapter))return base(s,cursor)
    const url=new URL(s.endpoint)
    if(s.adapter==='models')url.search=new URLSearchParams({sort:'createdAt',direction:'-1',limit:'50'}).toString()
    if(s.adapter==='posts'){
      if(url.origin!=='https://api.x.com'||!/^\/2\/users\/\d+\/tweets$/.test(url.pathname)||!s.credentialRef)
        throw new UpstreamError('需要 X 用户时间线 API 地址和授权引用')
      url.search=new URLSearchParams({'tweet.fields':'created_at,author_id',max_results:'50'}).toString()
    }
    const r=await read(url.href,cursor,s.credentialRef?secret(s.credentialRef):undefined)
    const entries=r.unchanged?[]:s.adapter==='models'?models(r.body,r.address):
      s.adapter==='posts'?posts(r.body):listing(r.body,r.address,s.adapter==='hn')
    return {address:r.address,entries,cursor:r.cursor,unchanged:r.unchanged}
  }
}
