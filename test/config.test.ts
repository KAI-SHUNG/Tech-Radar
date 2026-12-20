import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {configuration} from '../src/application/config.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {seed,examples} from '../src/adapters/configSeed.ts'
import {simulated} from '../src/adapters/simulated.ts'
import {plan} from '../src/domain/sources.ts'

test('topics persist, preview and pause with optimistic concurrency',t=>{
  const dir=mkdtempSync(join(tmpdir(),'radar-'))
  const file=join(dir,'test.sqlite')
  let db=configStore(file,seed)
  t.after(()=>{db.close();rmSync(dir,{recursive:true})})
  const service=configuration(db,examples,simulated)
  const item={...service.state().defaults.topics,id:'',name:'嵌入式视觉',includeAny:['视觉里程计'],excludeAny:['招聘']}
  const edit={revision:1,action:'apply',kind:'topics',samples:examples,item,target:0}
  assert.throws(()=>service.change({...edit,item:{...item,weight:0}}))
  service.change(edit)
  assert.throws(()=>service.change(edit),/冲突/)
  db.close()
  db=configStore(file,seed)
  const restarted=configuration(db,examples,simulated)
  const saved=restarted.state().current.topics[0]
  assert.equal(saved.name,item.name)
  const preview=restarted.change({...edit,revision:2,item:{...saved,enabled:false},action:'preview'})
  assert('before' in preview)
  assert.deepEqual(preview.before?.reasons.slice(-2),['命中 · 视觉里程计','排除 · 招聘'])
  assert.equal(preview.after?.queries.length,0)
  assert.equal(db.history().length,2)
})

test('shared subscriptions, source replacement, health, validation and rollback',async t=>{
  const db=configStore(':memory:',seed)
  t.after(()=>db.close())
  const app=configuration(db,examples,simulated,['RADAR_SOURCE_VENDOR'])
  const initial=db.get()
  assert.equal(plan(initial).length,1)
  assert.equal(plan(initial)[0].bindings.length,2)
  const item={...initial.sources[0],endpoint:'https://example.org/new',credentialRef:'RADAR_SOURCE_VENDOR'}
  const change={action:'apply',kind:'sources',revision:1,samples:[],item,links:initial.bindings.slice(1)}
  for(const endpoint of ['https://localhost','http://localhost','https://example.org/?key=abcd','https://u:p@example.org']){
    assert.throws(()=>app.change({...change,item:{...item,endpoint}}))
  }
  assert.throws(()=>app.change({...change,links:[...initial.bindings,...initial.bindings]}))
  assert.throws(()=>app.change({...change,item:{...item,credentialRef:'raw-secret'}}))
  assert.throws(()=>app.change({...change,item:{...item,pollMinutes:-1}}))
  assert.equal(db.get().revision,1)
  app.change(change)
  assert.deepEqual(db.get().topics,initial.topics)
  assert.deepEqual(plan(db.get())[0].bindings,change.links)
  assert.equal(plan(db.get())[0].endpoint,item.endpoint)
  await app.change({...change,revision:2,action:'test'})
  assert(db.health(item)?.lastSuccess)
  assert.equal(db.health(initial.sources[0]),undefined)
  assert.equal(db.get().revision,2)
  app.change({...change,revision:2,item:{...item,enabled:false}})
  assert.deepEqual(plan(db.get()),[])
  app.change({...change,revision:3,action:'rollback',target:1})
  assert.deepEqual(db.get(),{...initial,revision:4})
  app.change({...change,revision:4,action:'delete'})
  assert.deepEqual(db.get().bindings,[])
})

test('replace the connection adapter and bind a new topic without changing the planner',async t=>{
  const db=configStore(':memory:',seed)
  t.after(()=>db.close())
  const app=configuration(db,examples,s=>({...simulated(s),ok:false,error:'offline'}))
  const source=seed.sources[0]
  const edit={revision:1,action:'test',kind:'sources',item:source,samples:[]}
  await app.change(edit)
  assert.equal(db.health(source)?.error,'offline')
  assert.equal(db.history().length,1)
  const item={...seed.topics[0],id:'',name:'新主题'}
  app.change({...edit,kind:'topics',item,action:'apply',links:[{...seed.bindings[0],weight:3}]})
  assert.equal(plan(db.get())[0].bindings.length,3)
  const saved=db.get().topics[0]
  app.change({...edit,revision:2,kind:'topics',item:saved,action:'apply',links:[{...seed.bindings[0],enabled:false}]})
  assert.deepEqual(plan(db.get()),plan(seed))
  app.change({...edit,revision:3,action:'apply',item:{...source,adapter:'repository',endpoint:'https://github.com/example/demo'}})
  assert.equal(plan(db.get())[0].endpoint,'https://github.com/example/demo')
  assert.equal(db.health(db.get().sources[0]),undefined)
})
