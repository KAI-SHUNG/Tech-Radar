import test from 'node:test'
import assert from 'node:assert/strict'
import {workStore,digest} from '../src/adapters/work.ts'
import {sqliteStore} from '../src/adapters/sqlite.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {seed} from '../src/adapters/configSeed.ts'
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
