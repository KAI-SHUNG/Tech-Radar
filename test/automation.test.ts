import test from 'node:test'
import assert from 'node:assert/strict'
import {workStore,digest} from '../src/adapters/work.ts'
import {sqliteStore} from '../src/adapters/sqlite.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {seed} from './legacy-config.ts'
import {seed as openSeed} from '../src/adapters/configSeed.ts'
import {topic,topicPreview} from '../src/domain/topics.ts'
import {budget} from '../src/application/budget.ts'
import {discovery} from '../src/application/discovery.ts'
import {research} from '../src/application/research.ts'
import {automation,authorized} from '../src/application/automation.ts'
import {delivery,type Channel} from '../src/application/delivery.ts'
import {collection} from '../src/application/collection.ts'
import {sections} from '../src/domain/brief.ts'
import {axes} from '../src/domain/rubric.ts'
import {routes} from '../src/web/routes.ts'
import {local,webhook} from '../src/adapters/channels.ts'

test('official feed → semantic discovery → revision link, isolation, retry, unchanged and cancellation',async t=>{
  const versions=configStore(':memory:',seed),db=workStore(':memory:'),reports=sqliteStore(':memory:'),journal=sqliteJournal(':memory:')
  t.after(()=>{for(const store of [versions,db,reports,journal])store.close()})
  let now=Date.now(),calls=0,scans=0
  const clock=()=>now
  const answer={title:'新品',body:'先核查',sections:Object.fromEntries(Object.keys(sections).map(k=>[k,{lines:[{text:'待确认',refs:[1]}]}])),
    ratings:Object.fromEntries(axes.flatMap(a=>a.criteria.map(([k])=>[k,{score:null,refs:[],reason:'缺少证据'}])))}
  const shared={versions,db,reports,digest,clock,journal}
  const studies=research({...shared,name:'fake',probe:async()=>{},authorize:l=>authorized(versions.get(),l),
    model:{infer:async()=>{calls++;return answer}},
    gather:async lead=>({lead,queries:[],gaps:[],sources:[{...lead,kind:'官方',checked:true}]})})
  const paths=routes('https://example.org/news')
  const delivered:string[]=[]
  let attempts=0,visible=false
  const remote:Channel={...local,id:'remote',external:true,send:async m=>{delivered.push(m.url);return 'sent'}}
  const broken:Channel={...remote,id:'broken',send:async()=>{attempts++;return 'retry'}}
  const outbox=delivery({...shared,channels:[broken,remote,local],readable:async()=>visible,link:r=>paths.link(r),records:studies.records,home:()=>paths.library})
  const auto=automation({...shared,studies,templates:[],outbox,model:{infer:async({text})=>{
    scans++
    assert.doesNotMatch(text,/manual-query|old-news|job opening/)
    return {matches:[{n:1,name:'Orbit',topicId:'desktop',reason:'直接控制电脑'}]}
  }}})
  function change(action:string,id?:string){
    auto.change({action,id,revision:versions.get().revision,settings:action==='monitoring'?{enabled:true,hours:1,days:7}:
      {since:0,enabled:true,first:true,updates:true,topics:[],priorities:['P2']}})
  }
  for(const c of ['remote','local','broken'])change('channel',c)
  change('monitoring')
  const entry={title:'Meet Orbit',text:'An assistant that operates a screen',url:'https://example.org/news/post',published:new Date(now).toISOString()}
  const collector=collection(versions,async()=>({address:'feed',entries:[entry,
    {...entry,title:'old-news',url:entry.url+'1',published:'2000-01-01'}]}),journal,clock)
  journal.commit({key:'quick',label:'Manual',minutes:1,revision:1,provider:'foo',at:now,next:now,count:0,detail:'',state:'成功'},
    [{...entry,title:'manual-query'}])
  await collector.poll()
  await Promise.all([auto.tick(),auto.tick()])
  await studies.pump()
  await outbox.pump()
  assert.equal(scans,1)
  assert.equal(delivered.length,0)
  assert.equal(outbox.state().events.length,1)
  now+=1000
  entry.text='Updated screen support'
  await collector.poll(true)
  await auto.tick()
  await studies.pump()
  await Promise.all([outbox.pump(),outbox.pump()])
  assert.equal(attempts,0)
  assert.equal(delivered.length,0)
  assert.ok(outbox.state().events.some(e=>e.channel==='local'&&e.event==='update'&&e.status==='sent'))
  visible=true
  now+=60000
  await outbox.pump()
  const row=reports.latest()[0]
  assert.deepEqual(delivered,[paths.link(row)])
  const path=paths.parse(new URL(delivered[0]).pathname)
  assert.ok(path?.kind==='article'&&path.revision&&reports.get(path.id,path.revision)?.ai.includes(path.revision))
  assert.equal(attempts,1)
  for(let i=0;i<3;i++){now+=120000;await outbox.pump()}
  assert.equal(attempts,2)
  assert.equal(outbox.state().events.find(e=>e.channel==='broken')?.status,'failed')
  now+=3600000
  await auto.tick()
  await studies.pump()
  await outbox.pump()
  assert.equal(calls,2)
  assert.equal(studies.records()[0].status,'unchanged')
  assert.equal(delivered.length,1)
  assert.equal(scans,2)
  const cfg=versions.get()
  cfg.sources[0].enabled=false
  cfg.revision++
  versions.append(cfg,'pause')
  now+=3600000
  await auto.tick()
  assert.equal(studies.records().length,3)
})
test('external channel needs explicit server authorization and public URL',async()=>{
  const c=webhook(()=>'',false,async()=>{throw Error('unreachable')})
  assert.equal(await c.send({title:'',body:'',url:''}),'failed')
})

test('a description-only subscription has no keyword searches and requires a scope',()=>{
  const [item]=openSeed.topics
  const validated=topic(item.id,item)
  assert.deepEqual(validated.includeAny,[])
  assert.deepEqual(topicPreview(validated,['新品']).queries,[])
  assert.throws(()=>topic(item.id,{...item,description:' '}),/说明/)
  assert.throws(()=>topic(item.id,{...item,search:{...item.search,enabled:true}}),/关键词/)
})

test('unfamiliar launches survive semantic screening without keywords, one automatic study and all candidates visible',async t=>{
  const cfg=structuredClone(openSeed)
  cfg.topics[0].excludeAny=['job opening']
  cfg.topics.push({...cfg.topics[0],id:'other',name:'节约资源'})
  cfg.bindings.push({...cfg.bindings[0],topicId:'other'})
  const versions=configStore(':memory:',cfg),db=workStore(':memory:'),reports=sqliteStore(':memory:'),journal=sqliteJournal(':memory:')
  t.after(()=>{for(const store of [versions,db,reports,journal])store.close()})
  const now=Date.now(),clock=()=>now,shared={versions,db,reports,digest,clock,journal}
  let scans=0
  const model={infer:async({text}:{text:string})=>{
    scans++
    const {topics,articles}=JSON.parse(text)
    assert.equal(topics[0].description,versions.get().topics[0].description)
    assert.deepEqual(articles.map((a:{title:string})=>a.title).sort(),['Annual meeting','Introducing Luma','New Solis'])
    const matches=['Solis','Luma'].map(name=>({
      n:articles.findIndex((a:{title:string})=>a.title.includes(name))+1,
      name,topicId:topics[0].id,reason:'公告说明了新用途和落地方式'
    }))
    return {matches:[...matches,{...matches[0],topicId:'other',reason:'降低内存消耗'}]}
  }}
  const studies=research({...shared,name:'fixture',model,authorize:l=>authorized(versions.get(),l),
    probe:async()=>{},gather:async()=>{throw Error('no live calls')}})
  const outbox=delivery({...shared,records:studies.records,channels:[],readable:async()=>false,link:()=>'',home:()=>''})
  const auto=automation({...shared,model,studies,templates:[],outbox})
  auto.change({action:'monitoring',revision:1,settings:{enabled:true,days:7,hours:24}})
  const entries=[['Introducing Luma','A lens that measures depth in total darkness'],
    ['New Solis','A compiler that halves peak memory on embedded targets'],
    ['Annual meeting','Join our annual meeting'],['JOB   OPENING','Join us']].map(([title,text],i)=>({
      title,text,url:'https://example.org/'+i,published:new Date(now).toISOString()}))
  const collector=collection(versions,async s=>({address:s.endpoint,entries}),journal,clock)
  const app=discovery(versions,journal,collector,[],clock,undefined,studies,auto)
  await app.tick()
  await app.tick()
  assert.equal(scans,1)
  assert.deepEqual(studies.records().map(r=>r.lead.name),['Solis'])
  const candidates=app.state().candidates
  assert.deepEqual(candidates.map(c=>c.evidence[0].product).sort(),['Luma','Solis'])
  assert(candidates.every(c=>c.evidence[0].review?.verdict==='relevant'))
  assert.deepEqual(auto.state().scans[0].names,['Solis','Luma'])
  assert.equal(candidates.find(c=>c.evidence[0].product==='Solis')?.matches.length,2)
  await app.action({action:'select',id:candidates.find(c=>c.evidence[0].product==='Luma')!.id,chosen:true})
  assert.equal(studies.records()[0].lead.name,'Luma')
  const next=versions.get()
  next.topics[0].description='Changed scope'
  next.revision++
  versions.append(next,'scope')
  assert.equal(app.state().candidates.length,0)
  await app.tick()
  assert.equal(studies.records().length,2)
  assert.equal(auto.state().scans[0].detail,'匹配项已有调研任务')
})

test('optional searches leave the last shared call for report generation',async t=>{
  const versions=configStore(':memory:',openSeed),journal=sqliteJournal(':memory:')
  t.after(()=>{versions.close();journal.close()})
  const quota=budget(versions,journal,()=>10000)
  const backend={daily:2,provider:{id:'fixture',name:'fixture',ready:()=>true,plans:()=>[],search:async()=>[]}}
  const web=quota.search(backend,1)
  const request={language:'en',page:1,query:'query',sort:'relevance'}
  await web.search(request)
  await assert.rejects(web.search(request),/配额/)
  const m=quota.model(backend,{infer:async()=>true})
  const infer=()=>m.infer({text:'',instruction:'',schema:{}},new AbortController().signal)
  assert.equal(await infer(),true)
  assert.throws(infer,/配额/)
})
