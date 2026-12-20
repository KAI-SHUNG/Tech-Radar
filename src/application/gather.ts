import {checkedUrl,type Material} from '../domain/brief.ts'
import type {Gather} from './research.ts'
import type {SearchProvider} from './discovery.ts'

export type ReadPage=(url:string)=>Promise<{text:string,links:Material[]}>
export function gather(read:ReadPage,web:SearchProvider,repos:SearchProvider):Gather{
  return async(lead,check)=>{
    const queries:string[]=[],gaps:string[]=[]
    const root:Material={title:lead.title,url:checkedUrl(lead.url),text:lead.text.slice(0,1500),kind:lead.official?'官方订阅':'候选线索',published:lead.published,checked:false}
    const sources=[root]
    const add=(m:Material)=>{
      try{
        m.url=checkedUrl(m.url)
        if(!sources.some(s=>s.url===m.url))sources.push(m)
      }catch{/* never emit an unsafe reference */}
    }
    const domain=new URL(root.url).hostname.replace(/^www\./,'')
    const product=lead.name.slice(0,85)
    const name=[lead.publisher,product].join(' ')
    const searches=[
      {backend:web,term:name+' official demo video platform release system requirements',kind:'发布与演示'},
      {backend:web,term:name+' alternatives comparison open source '+lead.topic,kind:'竞品线索'},
      {backend:repos,term:product,kind:'仓库元数据'}
    ]
    const [original,...responses]=await Promise.allSettled([read(root.url),...searches.map(async({backend,term,kind})=>{
      check()
      const request=backend.plans({term,exclude:[],languages:['en'],after:''})[0]
      queries.push(backend.name+' · '+request.query+' · '+request.sort+' · p'+request.page)
      const rows=await backend.search(request)
      return rows.filter(r=>r.url.startsWith('https://')).map((r):Material=>({title:r.title,url:r.url,kind,
        text:[r.text.slice(0,1100),r.license?'许可标识 '+r.license:''].join(' '),published:r.published,checked:!!r.owner}))
    })] as const)
    check()
    if(original.status==='fulfilled'){
      root.text=original.value.text
      root.checked=true
      original.value.links.forEach(add)
    }else gaps.push('原页无法解析，保留来源摘要。')
    const pages:Material[]=sources.filter(s=>s.kind==='支持文档').slice(0,2)
    responses.forEach((r,i)=>{
      if(r.status==='rejected'&&r.reason instanceof Error&&r.reason.message.startsWith('配额')){
        gaps.push(searches[i].kind+'补查受配额或限流限制。')
        return
      }
      if(r.status==='rejected'||!r.value.length){gaps.push(searches[i].kind+'补查无有效结果。');return}
      for(const row of r.value.slice(0,8)){
        add(row)
        if(i<2&&pages.length<5&&row.url!==root.url&&
          (new URL(row.url).hostname.endsWith('.'+domain)||new URL(row.url).hostname===domain||pages.length<2))pages.push(row)
      }
    })
    await Promise.all(pages.map(async m=>{
      try{
        const page=await read(m.url)
        m.checked=true
        m.text=page.text.slice(0,m.kind==='支持文档'?6800:2700)
        if((new URL(m.url).hostname.endsWith('.'+domain)||new URL(m.url).hostname===domain)&&m.title.toLowerCase().includes(product.toLowerCase()))page.links.forEach(add)
      }catch{/* retain a labelled snippet */}
    }))
    return {lead,sources,gaps,queries}
  }
}
