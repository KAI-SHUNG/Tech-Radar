import {load} from 'cheerio'
import type {Material} from '../domain/brief.ts'

type Request=(url:string,cursor:{})=>Promise<{body:string,address:string}>
export function pageReader(read:Request){
  return async(url:string)=>{
    const page=await read(url,{})
    const $=load(page.body)
    const links:Material[]=[]
    const seen=new Set<string>()
    // Hydrated players often have no iframe until the user clicks. Read data only.
    const metadata=page.body.replaceAll('\\"','"')
    for(const m of metadata.matchAll(/"(?:videoEmbedUrl|embedUrl)"\s*:\s*"https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})(?:\?[^"]*)?"/gi)){
      const url='https://www.youtube.com/watch?v='+m[1]
      if(seen.has(url)||links.length>=4)continue
      seen.add(url)
      links.push({title:'原页内嵌视频 · YouTube',url,text:'从原文播放器字段提取，未播放或交互测试',kind:'演示入口',checked:false})
    }
    $('video[src],video source[src],iframe[src],a[href]').each((_,el)=>{
      const row=$(el),path=row.attr('src')||row.attr('href')
      const label=row.text().replace(/\s+/g,' ').trim()
      if(!path||!URL.canParse(path,page.address))return
      const u=new URL(path,page.address)
      const domain=new URL(page.address).hostname.replace(/^www\./,'')
      if((u.hostname===domain||u.hostname.endsWith('.'+domain))&&
        /^(help|support|docs)\./.test(u.hostname)&&u.pathname.length>2&&!u.search&&!u.hash&&
        u.protocol==='https:'&&!u.username&&!u.password&&links.length<6&&!seen.has(u.href)){
        links.push({title:label.slice(0,80)||'原厂文档',url:u.href,text:'发布页提供的支持链接，正文待核验',kind:'支持文档',checked:false})
        seen.add(u.href)
        return
      }
      if(!/^(www\.)?(youtube\.com|youtu\.be)$/.test(u.hostname)&&!/(demo|watch video|观看演示|演示视频|\.mp4|\.webm)/i.test(label+' '+u.pathname))return
      if(u.protocol!=='https:'||u.username||u.password||u.href.includes('?')&&u.hostname!=='www.youtube.com'||seen.has(u.href)||links.length>=6)return
      if(u.hostname.includes('youtube.com')&&!u.searchParams.has('v')&&!u.pathname.includes('/embed/'))return
      seen.add(u.href)
      links.push({title:label.slice(0,80)||'页面内嵌媒体',url:u.href,text:'原页提供的媒体链接，未播放或交互测试',kind:'演示入口',checked:false})
    })
    $('script,style,nav,footer,noscript,svg,header nav').remove()
    const content=$('article').first().length?$('article').first():$('main').first().length?$('main').first():$('body')
    const text=content.find('h1,h2,h3,p,li,td').toArray().map(e=>$(e).text()).join(' ').replace(/\s+/g,' ').trim()||content.text().trim()
    if(text.length<80)throw Error('正文缺失')
    return {text:text.slice(0,6800),links}
  }
}
