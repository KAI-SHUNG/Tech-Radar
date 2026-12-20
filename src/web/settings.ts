import type {IncomingMessage,ServerResponse} from 'node:http'
import type {Configuration} from '../application/config.ts'
import type {Routes} from './routes.ts'
import {layout} from './page.ts'
import {esc} from './ui.ts'

import type {Discovery} from '../application/discovery.ts'
import {monitorPage} from './monitor.ts'
export async function settingsRequest(req:IncomingMessage,res:ServerResponse,path:string,paths:Routes,config:Configuration,monitor?:Discovery){
  const base=new URL(paths.origin)
  if(!['127.0.0.1','localhost'].includes(base.hostname)||req.headers.host!==base.host||
    (req.headers['sec-fetch-site']==='cross-site'&&[paths.config,paths.activity].includes(path))){
    res.writeHead(403).end('Local administration only')
    return
  }
  if(path===paths.monitor){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(monitorPage(paths))
    return
  }
  if(path===paths.settings){
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(layout(paths,'雷达设置',
      `<main id="settings" data-api="${esc(paths.config)}">
      <div class="heading"><h1>雷达设置</h1><span id="revision"></span></div>
      <p class="muted">保存后自动按周期运行 · <a href="${paths.monitor}">查看来源健康与运行记录 →</a></p>
      <nav id="tabs"></nav><div id="notice" role="status"></div>
      <div class="editor"><section id="items"></section><section id="fields"></section></div>
      </main>`,'settings'))
    return
  }
  res.setHeader('Content-Type','application/json; charset=utf-8')
  if(path===paths.activity&&!monitor){res.writeHead(503).end('{}');return}
  function dashboard(data:ReturnType<Discovery['state']>){
    return JSON.stringify({...data,studies:data.studies?.map(t=>({...t,
      preview:t.revision?paths.preview({reportId:t.reportId,revision:t.revision}):undefined,
      url:t.revision?paths.link({reportId:t.reportId,revision:t.revision}):undefined}))})
  }
  if(req.method==='GET'){res.end(path===paths.activity?dashboard(monitor!.state()):JSON.stringify(config.state()));return}
  if(req.method!=='POST'||req.headers.origin!==paths.origin||req.headers['content-type']!=='application/json'){
    res.writeHead(403).end('{}');return
  }
  try{
    const chunks:Buffer[]=[]
    let size=0
    for await(const chunk of req){
      size+=chunk.length
      if(size>128000){res.writeHead(413).end('{"error":"请求过大"}');return}
      chunks.push(chunk)
    }
    const input=JSON.parse(Buffer.concat(chunks).toString())
    if(path===paths.activity){
      res.end(dashboard(await monitor!.action(input)))
      return
    }
    const result=await config.change(input)
    res.end(JSON.stringify(result))
  }catch(e){
    const error=e instanceof Error && e.constructor===Error && !('code' in e)?e.message:'配置格式无效'
    res.writeHead(error.startsWith('版本冲突')?409:400).end(JSON.stringify({error}))
  }
}
