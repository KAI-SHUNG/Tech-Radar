import {load} from 'cheerio'
import {UpstreamError,type SourceAdapter,type Entry} from '../application/collection.ts'
import type {Source} from '../domain/sources.ts'

function clean(text:string){return text.replace(/\s+/g,' ').trim()}
function date(text:string){
  if(Number.isFinite(Date.parse(text)))return new Date(text).toISOString()
}
export function parseSource(body:string,address:string,feed:boolean):Entry[]{
  if(feed||/^\s*(?:<\?xml|<rss\b|<feed\b|<rdf:RDF)/i.test(body)){
    const $=load(body,{xml:true})
    if(!$('rss,feed,rdf\\:RDF').length)throw new UpstreamError('未识别 RSS / Atom')
    return $('item,entry').toArray().map(el=>{
      const item=$(el),link=item.find('link[rel="alternate"],link:not([rel])').first()
      const title=clean(item.find('title').text())
      const href=link.attr('href')||link.text().trim()
      const guid=item.find('guid,id').first().text().trim()
      const url=new URL(href||(/^https?:/.test(guid)?guid:address),address)
      if(!/^https?:$/.test(url.protocol)||url.username||url.password)throw new UpstreamError('条目链接无效')
      const html=item.find('content,content\\:encoded').first().text()||item.find('description,summary').first().text()
      return {title:title||guid||url.href,url:url.href,text:clean(load(html).text()),
        event:guid||(!href?title:undefined),published:date(item.find('published,pubDate,dc\\:date').first().text()||item.find('updated').first().text())}
    })
  }
  const $=load(body)
  $('script,style,nav,footer,noscript,svg').remove()
  const text=clean(($('main,article').length?$('main,article').first():$('body')).text())
  if(!text)throw new UpstreamError('页面没有可读正文')
  return [{title:clean($('title').first().text()||$('h1').first().text())||address,text,url:address,
    published:date($('meta[property="article:published_time"]').attr('content')||'')}]
}
function endpoint(s:Source){
  if(s.adapter==='repository'&&/^https:\/\/github\.com\/[^/]+\/[^/]+\/?$/.test(s.endpoint))
    return s.endpoint.replace(/\/$/,'')+'/releases.atom'
  if(s.adapter==='channel'&&!s.endpoint.startsWith('https://')){
    if(!/^UC[\w-]{22}$/.test(s.endpoint))throw new UpstreamError('请提供频道的 HTTPS 地址或 YouTube UC 频道 ID')
    return 'https://www.youtube.com/feeds/videos.xml?channel_id='+s.endpoint
  }
  return s.endpoint
}
type Reader=(url:string,cursor:import('../application/collection.ts').Cursor,credentials?:{host:string,token:string})=>Promise<{address:string,body:string,cursor:import('../application/collection.ts').Cursor,unchanged?:boolean}>
export function sourceAdapter(read:Reader,secret:(name:string)=>{host:string,token:string}):SourceAdapter{
  return async(s,cursor)=>{
    const r=await read(endpoint(s),cursor,s.credentialRef?secret(s.credentialRef):undefined)
    return {address:r.address,cursor:r.cursor,unchanged:r.unchanged,entries:r.unchanged?[]:parseSource(r.body,r.address,s.adapter==='feed')}
  }
}
