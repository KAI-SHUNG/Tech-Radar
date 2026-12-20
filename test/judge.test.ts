import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {axes,calculate} from '../src/domain/rubric.ts'
import {collection} from '../src/application/collection.ts'
import {discovery} from '../src/application/discovery.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {deepseek} from '../src/adapters/search.ts'

function answers(){
  return Object.fromEntries(axes.flatMap(a=>a.criteria.map(([key])=>[key,
    {score:key==='workflow'?4:null,refs:key==='workflow'?[1]:[],reason:'测试依据'}])))
}
test('anchored rubric rejects invalid or missing references and keeps unknown separate from zero',()=>{
  const allowed=new Set([1])
  const [importance,value]=calculate(answers(),allowed)
  assert.deepEqual([importance.low,importance.high,importance.coverage],[28,93,35])
  assert.equal(value.coverage,0)
  const rate=(score:unknown,refs:number[])=>calculate({...answers(),workflow:{score,refs,reason:'依据'}},allowed)
  assert.equal(rate(0,[1])[0].high,65)
  for(const score of [-1,4.5,6,'4'])assert.throws(()=>rate(score,[1]))
  assert.throws(()=>rate(3,[2]))
  assert.throws(()=>rate(3,[]))
  assert.throws(()=>calculate({},allowed))
})
test('open intent, bounded merge, one charge, persistent evaluation, no automatic scoring',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'radar-judge-'))
  const file=join(dir,'db')
  let db=sqliteJournal(file)
  const store=configStore(':memory:',seed)
  t.after(()=>{db.close();store.close();rmSync(dir,{recursive:true})})
  let calls=0
  const provider=deepseek(()=>'test',async(_,init)=>{
    assert.match(JSON.parse(String(init?.body)).query,/海洋监测/)
    return Response.json({results:['Wave release','Wave launch','wave-cli'].map((title,i)=>({title,url:'https://example.org/'+i}))})
  })
  const build=()=>discovery(store,db,collection(store,async()=>{throw Error()},db),[{
    provider,daily:5,review:async(_,intent,entries)=>{
      assert.equal(intent,'海洋监测')
      return entries.map(e=>({...e,review:{verdict:'relevant',reason:'OK'}}))
    }
  }],Date.now,{quotaId:provider.id,name:'test',model:{async infer({text}){
    calls++
    const {documents}=JSON.parse(text)
    assert.deepEqual(documents.map((e:{title:string})=>e.title),['Wave release','Wave launch'])
    return {summary:'摘要',decision:'同一次发布',same:[1,2],ratings:answers()}
  }}})
  const app=build()
  const found=await app.action({action:'search',term:'Wave',intent:'海洋监测'})
  assert.equal(found.candidates.length,3)
  assert.equal(calls,0)
  const id=found.candidates[0].id
  const result=await app.action({action:'judge',id})
  assert.equal(result.candidates.length,2)
  assert.equal(result.candidates[0].judgment?.axes[0].low,28)
  assert.equal(result.candidates[1].title,'wave-cli')
  db.close()
  db=sqliteJournal(file)
  await build().action({action:'judge',id})
  assert.equal(calls,1)
  assert.equal(db.evidence().length,6)
  await assert.rejects(build().action({action:'judge',id:result.candidates[1].id}),/额度/)
})
