import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {deepseek,github} from '../src/adapters/search.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {discovery,type SearchProvider,type RequestPlan} from '../src/application/discovery.ts'
import {collection,type Entry} from '../src/application/collection.ts'
import {reviewer} from '../src/application/review.ts'
const approve=reviewer({infer:async({text})=>({results:JSON.parse(text).documents.map(({id}:{id:number})=>({id,verdict:'relevant',reason:'测试通过'}))})})

test('Skydive only: blind recall, owner identity, provider swap, selection, quota',async t=>{
  const snapshot:(Entry & {run:RequestPlan})[]=JSON.parse(readFileSync('test/recall.json','utf8'))
  const db=configStore(':memory:',seed)
  const journal=sqliteJournal(':memory:')
  t.after(()=>{db.close();journal.close()})
  const now=()=>Date.parse('2026-12-19T12:00:00Z')
  const poll=collection(db,async s=>({address:s.endpoint,entries:[]}),journal,now)
  const queries:string[]=[]
  const replacement:SearchProvider={...github(()=>''),id:'snapshot',async search(request){
    queries.push(request.query)
    return snapshot.filter(s=>s.run.query===request.query&&s.run.page===request.page)
  }}
  const app=discovery(db,journal,poll,[{provider:replacement,daily:5}],now)
  const result=await app.action({action:'search',term:'Skydive'})
  assert.equal(queries.length,5)
  assert(!queries.some(q=>/freefall|deskdive/i.test(q)))
  for(const title of ['walidboulanouar/freefall','colonelpanic8/freefall','lymvista/DeskDive']){
    assert.equal(result.candidates.filter(c=>c.title===title).length,1,title)
  }
  const id=result.candidates[0].id
  await app.action({action:'select',id,chosen:true})
  assert.equal(app.state().candidates[0].chosen,true)
  await app.search('Skydive')
  assert.equal(queries.length,5)
  assert.equal(journal.logs()[0].state,'限流')
})
test('DeepSeek request, zh/en plans, independent search, reprint grouping and priority change',async t=>{
  const data=structuredClone(seed)
  data.topics[0].includeAny=['Radar']
  data.topics[1].enabled=false
  data.sources[0].enabled=false
  const db=configStore(':memory:',data)
  const journal=sqliteJournal(':memory:')
  t.after(()=>{db.close();journal.close()})
  const calls:string[]=[]
  const provider=deepseek(()=>'fake-test',async(url,init)=>{
    assert.equal(url,'https://api.deepseek.com/v1/tools/search')
    calls.push(JSON.parse(String(init?.body)).query)
    return Response.json({results:Array.from({length:5},(_,i)=>({title:'Radar launch',url:'https://www.example.org/'+i,summary:'Radar news'}))})
  })
  const app=discovery(db,journal,collection(db,async()=>{throw Error()},journal),[{provider,daily:8,review:approve}])
  await app.tick()
  assert.deepEqual(calls.map(q=>q.slice(-7)),['lang:zh','lang:en'])
  const [one]=app.state().candidates
  assert.equal(app.state().candidates.length,1)
  assert.equal(new Set(one.evidence.map(e=>e.url)).size,5)
  assert.equal(one.matches[0].weight,1.2)
  assert(!('score' in one))
  assert(!JSON.stringify(app.state()).includes('fake-test'))
  const next=db.get()
  next.topics[0].weight=2
  next.revision++
  db.append(next,'weight')
  assert.equal(app.state().candidates[0].matches[0].weight,2)
  assert.equal(db.get(1).topics[0].weight,1.2)
})

test('only current hits returned; change host and disable other queries without losing snapshots',async t=>{
  const db=configStore(':memory:',seed)
  const journal=sqliteJournal(':memory:')
  t.after(()=>{db.close();journal.close()})
  const entry={title:'桌面智能体',text:'桌面智能体 release',url:'https://example.org/entry'}
  const source=collection(db,async s=>({address:s.endpoint,entries:[entry]}),journal)
  let found=true
  const provider=deepseek(()=>'test',async()=>Response.json({results:found?[entry]:[]}))
  const app=discovery(db,journal,source,[{provider,daily:10,review:approve}])
  await source.poll()
  assert.equal(app.state().candidates.length,1)
  const changed=db.get()
  changed.sources[0].endpoint='https://new.example.org'
  db.append({...changed,revision:2},'source')
  assert.equal(app.state().candidates.length,0)
  assert.equal(journal.evidence().length,1)
  const first=await app.search('桌面智能体')
  assert.equal(first?.hits.length,2)
  assert.deepEqual((await app.search('桌面智能体'))?.hits,first?.hits)
  found=false
  assert.equal((await app.search('桌面智能体'))?.hits.length,0)
  assert.equal(journal.evidence().length,3)
  await app.action({action:'limit',revision:2,id:provider.id,limit:0})
  assert.equal(app.state().providers[0].daily,0)
  await assert.rejects(app.action({action:'limit',revision:3,id:provider.id,limit:11}))
})
