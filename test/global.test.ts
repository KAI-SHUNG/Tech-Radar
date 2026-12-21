import {test} from 'node:test'
import assert from 'node:assert/strict'
import {workStore,digest} from '../src/adapters/work.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {deepseek,github} from '../src/adapters/search.ts'
import {collection} from '../src/application/collection.ts'
import {discovery} from '../src/application/discovery.ts'
import {queryPlanner} from '../src/application/queryPlanner.ts'
import {openDiscovery} from '../src/application/openDiscovery.ts'
import {budget} from '../src/application/budget.ts'
import {authorized} from '../src/application/automation.ts'
import type {Backend} from '../src/application/searchPorts.ts'

function setup(){
  const db=workStore(':memory:'),journal=sqliteJournal(':memory:'),config=configStore(':memory:',seed)
  return {db,journal,config,close:()=>{db.close();journal.close();config.close()}}
}
test('localized plans preserve a short proper name, cache calls and never accept an invalid language silently',async t=>{
  const {db,close}=setup()
  t.after(close)
  let calls=0,now=0
  const planner=queryPlanner({async infer(){
    calls++
    return {queries:[{language:'zh',query:'光学跟踪',exclude:['招聘']},{language:'en',query:'optical tracking',exclude:['jobs']},
      {language:'de',query:'site:wrong.test',exclude:[]}]}
  }},'test',db,digest,()=>now)
  const input={term:'Lens OS',intent:'实时跟踪',languages:['zh','en','de'],exclude:['招聘']}
  const [r]=await Promise.all([planner(input),planner(input)])
  assert.deepEqual(r.queries.map(q=>q.query),['Lens OS 光学跟踪','Lens OS optical tracking'])
  assert.equal(r.issues.length,1)
  await planner(input)
  assert.equal(calls,1)
  now=310000
  await planner(input)
  assert.equal(calls,2)
  const fail=queryPlanner({async infer(){throw Error('private')}},'other',db,digest)
  const blocked=await fail(input)
  assert.equal(blocked.queries.length,0)
  assert(!blocked.issues.join().includes('private'))
})
test('intent-only query uses metered translated phrases, isolates failures and records actual provenance',async t=>{
  const {db,config,journal,close}=setup()
  t.after(close)
  const meter=budget(config,journal)
  const backend:Backend={provider:deepseek(()=>'test',async(_,init)=>{
    const q=JSON.parse(String(init?.body)).query
    if(q.endsWith('lang:zh'))return new Response('',{status:500})
    return Response.json({results:[{title:'Unexpected optics',url:'https://example.org/new',summary:'test'}]})
  }),daily:9,review:async(_,__,entries)=>entries.map(e=>({...e,review:{verdict:'relevant',reason:'matched'}}))}
  backend.planner=queryPlanner(meter.model(backend,{async infer({text}){
    assert.deepEqual(JSON.parse(text).languages,['zh','en'])
    return {queries:[{language:'zh',query:'跟踪工具',exclude:[]},{language:'en',query:'motion tracker',exclude:[]}]}
  }}),'fixture',db,digest)
  const app=discovery(config,journal,collection(config,async()=>{throw Error()},journal),[backend])
  const r=await app.action({action:'search',intent:'只用一台摄像机追踪运动',languages:['zh','en','EN']})
  assert('result' in r&&r.result)
  assert.equal(r.result.hits.length,1)
  assert.equal(r.result.issues.length,1)
  assert.equal(r.candidates[0].evidence[0].run.query,'motion tracker lang:en')
  assert.equal(r.providers[0].used,4)
  assert.equal(r.result.queries[1].relevant,1)
  await assert.rejects(app.action({action:'search',term:'hi',languages:['en site:bad']}))
})
test('planner outage leaves the independent repository provider running',async t=>{
  const {db,journal,config,close}=setup()
  t.after(close)
  let web=0,repos=0
  const app=discovery(config,journal,collection(config,async()=>{throw Error()},journal),[
    {provider:deepseek(()=>'key',async()=>{web++;throw Error()}),daily:10,review:async()=>[],
      planner:queryPlanner({async infer(){throw Error()}},'bad',db,digest)},
    {provider:{...github(()=>''),search:async()=>{repos++;return []}},daily:10}
  ])
  assert((await app.search('device'))?.issues.length)
  assert(journal.logs().some(r=>r.label.includes('查询规划')&&r.state==='失败'))
  assert.equal(web,0)
  assert.equal(repos,4)
})
test('manual batches share slots across sources, resume and leave failed calls retryable',async t=>{
  const {db,journal,config,close}=setup()
  t.after(close)
  const cfg=config.get()
  cfg.sources.push({...cfg.sources[0],id:'second',name:'other'})
  cfg.bindings.push({...cfg.bindings[0],sourceId:'second'})
  config.append({...cfg,revision:2},'edit')
  const collector=collection(config,async s=>({address:s.endpoint,entries:Array.from({length:s.id==='second'?1:61},(_,i)=>({
    title:s.id+' item '+i,text:'',url:'https://example.org/'+s.id+'/'+i}))}),journal)
  await collector.poll()
  let calls=0
  const open=openDiscovery(config,collector,{async infer({text}){
    if(++calls===1)throw Error('do not expose credentials')
    const rows=JSON.parse(text).articles
    if(calls===2)assert(rows.some((r:{title:string})=>r.title==='second item 0'))
    return {matches:[]}
  }},'test',db,digest)
  await assert.rejects(open.scan(),e=>e instanceof Error&&!e.message.includes('credentials'))
  assert.equal(db.all('open-scan').length,0)
  const first=await open.scan()
  assert.equal(first.scanned,60)
  assert.equal(first.remaining,2)
  assert.equal((await open.scan('launches','second')).scanned,0)
  assert.equal((await open.scan()).scanned,2)
  assert.equal(calls,3)
})
test('open discovery uses public bound evidence only, reuses decisions, never starts studies and rejects stale replies',async t=>{
  const {db,journal,config,close}=setup()
  t.after(close)
  const cfg=config.get()
  cfg.sources[0].official=false
  cfg.sources.push({...cfg.sources[0],id:'restricted',credentialRef:'SECRET'})
  cfg.bindings.push({...cfg.bindings[0],sourceId:'restricted'})
  cfg.topics[0].excludeAny=['skip']
  config.append({...cfg,revision:2},'edit')
  const collector=collection(config,async s=>({address:s.endpoint,entries:[
    {title:s.credentialRef?'private':'Novel optic',text:'free',url:s.endpoint+'/a'},
    {title:'skip this',text:'',url:s.endpoint+'/b'}]}),journal)
  let calls=0
  const open=openDiscovery(config,collector,{async infer({text}){
    calls++
    assert(!text.includes('private'))
    assert.equal(JSON.parse(text).articles.length,1)
    if(calls===2)config.append({...config.get(),revision:4},'race')
    return {matches:[{n:1,name:'Novel optic',topicId:'launches',reason:'new measurement'}]}
  }},'test',db,digest)
  const app=discovery(config,journal,collector,[],Date.now,undefined,undefined,undefined,undefined,open)
  const r=await app.action({action:'open'})
  assert('openResult' in r)
  assert.equal(r.openResult.scanned,1)
  assert.equal(r.busy,false)
  const {lead}=open.findings(config.get())[0]
  assert(!authorized(config.get(),lead))
  assert(authorized(config.get(),{...lead,origin:'selected'}))
  assert.equal(r.candidates[0].title,'Novel optic')
  assert.equal(r.candidates[0].chosen,false)
  assert.equal(db.all('study').length,0)
  assert.equal(db.all('scan').length,0)
  assert.equal((await open.scan()).scanned,0)
  assert.equal(calls,1)
  cfg.topics[0].description='new scope'
  config.append({...cfg,revision:3},'change')
  assert.equal(app.state().candidates.length,0)
  await assert.rejects(open.scan(),/配置已变化/)
  assert.equal(db.all('open-scan').length,1)
})
