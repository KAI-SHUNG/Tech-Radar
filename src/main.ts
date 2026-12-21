import { reader } from './application/read.ts'
import { samples } from './adapters/samples.ts'
import { mkdirSync } from 'node:fs'
import { once } from 'node:events'
import { sqliteStore } from './adapters/sqlite.ts'
import { publish } from './application/publish.ts'
import { mountProbe,readable } from './web/probe.ts'
import { server } from './web/server.ts'
import { routes } from './web/routes.ts'
import { aiRoutes } from './application/ai.ts'
import { configuration } from './application/config.ts'
import { configStore } from './adapters/configStore.ts'
import { seed,examples,openTopic } from './adapters/configSeed.ts'
import {collection,connection} from './application/collection.ts'
import {sourceAdapter} from './adapters/source.ts'
import {streamAdapter} from './adapters/streams.ts'
import {catalog} from './adapters/catalog.ts'
import {publicHttp} from './adapters/publicHttp.ts'
import {sqliteJournal} from './adapters/journal.ts'
import {environment} from './adapters/environment.ts'
import {github,deepseek,repositoryEndpoint} from './adapters/search.ts'
import type {Backend} from './application/searchPorts.ts'
import {discovery} from './application/discovery.ts'
import {queryPlanner} from './application/queryPlanner.ts'
import {openDiscovery} from './application/openDiscovery.ts'
import {deepseekModel} from './adapters/deepseekModel.ts'
import {reviewer} from './application/review.ts'
import {budget} from './application/budget.ts'
import {workStore,digest} from './adapters/work.ts'
import {pageReader} from './adapters/material.ts'
import {research} from './application/research.ts'
import {gather} from './application/gather.ts'

import {authorized,automation} from './application/automation.ts'
import {delivery} from './application/delivery.ts'
import {companies} from './adapters/companies.ts'
import {local,webhook} from './adapters/channels.ts'

const port=Number(process.env.PORT || 4173)
const paths=routes(process.env.WEB_BASE_URL || 'http://127.0.0.1:'+port)
mkdirSync('.data',{recursive:true})
const store=sqliteStore('.data/reports.sqlite')
const probe=mountProbe(paths)
const env=environment()
const key=()=>env.value('DEEPSEEK_API_KEY')
const modelName=env.value('RADAR_REVIEW_MODEL')||'deepseek-flash'
const ai=aiRoutes({
  model:env.value('RADAR_MODEL_PROVIDER')||'deepseek-api',
  runner:'disabled'
},new Map([['deepseek-api',deepseekModel(key,modelName)]]),new Map())
console.log('AI routes',ai.status)
const versions=configStore('.data/settings.sqlite',seed)
const journal=sqliteJournal('.data/discovery.sqlite')
const backends:Backend[]=[
  {provider:deepseek(key),daily:env.value('RADAR_DEEPSEEK_DAILY')==='0'?0:null,review:ai.status.modelRegistered?reviewer(ai.model()):undefined,
    manualOnly:env.value('RADAR_WEB_MANUAL_ONLY')==='1'},
  {provider:github(()=>env.value('GITHUB_TOKEN')),daily:env.quota('RADAR_GITHUB_DAILY',120),manualOnly:env.value('RADAR_GITHUB_MANUAL_ONLY')==='1'}
]
const work=workStore('.data/work.sqlite')
const limits=budget(versions,journal)
const secret=(name:string)=>({host:process.env[name+'_HOST']||'',token:process.env[name]||''})
const adapter=streamAdapter(sourceAdapter(publicHttp,secret),publicHttp,secret,limits.search(backends[1]))
const config=configuration(versions,examples,connection(adapter),
  Object.keys(process.env).filter(k=>/^RADAR_SOURCE_[A-Z0-9_]+$/.test(k)&&!!process.env[k+'_HOST']),openTopic,catalog(repositoryEndpoint))
const inference=limits.model(backends[0],{infer:(input,signal)=>ai.model().infer(input,signal)})
backends[0].planner=queryPlanner(inference,modelName,work,digest)
const studies=research({db:work,reports:store,probe:probe.check,clock:Date.now,digest,
  gather:gather(pageReader(publicHttp),limits.search(backends[0]),limits.search(backends[1])),
  model:inference,name:modelName,authorize:l=>authorized(versions.get(),l)})
const publicPaths=routes(env.value('RADAR_PUBLIC_URL')||paths.origin,'public')
const publicHost=process.env.RADAR_PUBLIC_HOST
const publicPort=Number(process.env.RADAR_PUBLIC_PORT)
if(publicHost||process.env.RADAR_PUBLIC_PORT){
  if(!publicHost||!Number.isInteger(publicPort)||publicPort<1||publicPort>65535||
     !env.value('RADAR_PUBLIC_URL')||!publicPaths.origin.startsWith('https://')||publicPaths.prefix!==paths.prefix)
    throw Error('Public listener requires host, port and HTTPS URL with matching path prefix')
}
const outbox=delivery({db:work,clock:Date.now,digest,versions,reports:store,records:studies.records,
  readable:r=>readable(publicPaths,r),
  link:(r,external)=>(external?publicPaths:paths).link(r),
  home:external=>{const site=external?publicPaths:paths;return site.origin+site.library},
  channels:[local,webhook(env.value,publicPaths.origin.startsWith('https://'))]})
const auto=automation({db:work,clock:Date.now,digest,versions,journal,studies,model:inference,templates:companies,outbox})
const collector=collection(versions,adapter,journal)
const open=openDiscovery(versions,collector,inference,modelName,work,digest)
const monitor=discovery(versions,journal,collector,backends,Date.now,ai.status.modelRegistered?{model:ai.model(),name:modelName,quotaId:'deepseek'}:undefined,studies,auto,limits,open)
const reports=reader(store,store.notice)
const host=server(reports,paths,probe,config,monitor)
host.listen(port,'127.0.0.1')
await once(host,'listening')
try {
  for(const pair of samples().reverse()) await publish(store,probe.check,pair)
  if(publicHost){
    const site=server(reports,publicPaths)
    site.listen(publicPort,publicHost)
    await once(site,'listening')
    console.log('Public reports',publicPaths.origin+publicPaths.library)
  }
  console.log('Tech Radar',paths.origin+paths.library)
  let polling=false
  async function tick(){
    if(polling)return
    polling=true
    try{await monitor.tick()}catch{console.error('采集调度失败')}finally{polling=false}
  }
  setInterval(()=>outbox.pump().catch(()=>console.error('投递调度失败')),5000).unref()
  setInterval(tick,15000).unref()
  setInterval(()=>studies.pump().catch(()=>console.error('调研任务检查失败')),3000).unref()
} catch(err) {
  host.close()
  store.close()
  throw err
}
