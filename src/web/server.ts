import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import type { Reader } from '../application/read.ts'
import type { Routes } from './routes.ts'
import { page } from './page.ts'
import type { MountProbe } from './probe.ts'

import type { Configuration } from '../application/config.ts'
import { settingsRequest } from './settings.ts'
import type {Discovery} from '../application/discovery.ts'
export function server(read:Reader,paths:Routes,probe?:MountProbe,config?:Configuration,monitor?:Discovery) {
  const local=paths.audience==='local'
  const scripts=local?['automation.js','assessment.js','streams.js','monitor.js','subscriptions.js','settings.js']:[]
  const assets = new Map([...scripts,'settings.css','style.css','article.css','preview.css','app.js','terrain.js'].map(file =>
    [paths.asset(file),{body:readFileSync(new URL('./assets/'+file,import.meta.url)),mime:file.endsWith('css')?'text/css':'text/javascript'}]))
  return createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Content-Security-Policy',"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
    res.setHeader('Cache-Control','no-store')
    try {
      const url=new URL(req.url!, 'http://localhost')
      const path=url.pathname
      if(local&&config&&[paths.settings,paths.config,paths.monitor,paths.activity].includes(path)){
        await settingsRequest(req,res,path,paths,config,monitor)
        return
      }
      if (!['GET','HEAD'].includes(req.method ?? '')) {res.writeHead(405).end();return}
      if(path===paths.search){
        res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'})
        res.end(JSON.stringify(read.search(url.searchParams.get('q')??'')))
        return
      }
      if(path===paths.prefix.slice(0,-1)){res.writeHead(302,{Location:paths.prefix}).end();return}
      const asset=assets.get(path)
      if(asset){res.writeHead(200,{'Content-Type':asset.mime+'; charset=utf-8'}).end(asset.body);return}
      const key=req.headers['x-radar-check']
      const candidate=local&&typeof key==='string' ? probe?.lookup(key) : undefined
      const result=page(candidate ?? read,paths,path)
      if(result.filename){
        res.writeHead(200,{'Content-Type':'text/markdown; charset=utf-8','Content-Disposition':'attachment; filename="'+result.filename+'"'})
        res.end(result.markdown)
      } else res.writeHead(result.status,{'Content-Type':'text/html; charset=utf-8'}).end(result.html)
    }catch(error){
      console.error(error)
      res.writeHead(500).end('Could not load report')
    }
  })
}
