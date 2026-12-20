import {test} from 'node:test'
import assert from 'node:assert/strict'
import {deepseek} from '../src/adapters/search.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {discovery} from '../src/application/discovery.ts'
import {collection} from '../src/application/collection.ts'
import {reviewer} from '../src/application/review.ts'
import {rank} from '../src/domain/ranking.ts'

const entries=['Your first Skydive','Skydive 电脑操作软件','Skydive 高空运动','开源桌面工具','Skydive 招聘'].map((title,i)=>({title,url:'https://example.org/'+i,text:''}))
test('legacy ambiguous name alone cannot qualify, historical evidence retained',()=>{
  const evidence=entries.map((entry,i)=>({...entry,key:String(i),seen:0,observed:0,baseline:false,rank:i+1,
    run:{topicId:'quick',term:'skydive',label:'web',revision:1}}))
  assert.deepEqual(rank(seed,evidence).map(c=>c.title),[entries[1].title])
  assert.equal(evidence.length,5)
})
test('context, independent semantic gate, exclusions, quota and malformed reviews',async t=>{
  const store=configStore(':memory:',seed),db=sqliteJournal(':memory:')
  t.after(()=>{store.close();db.close()})
  const queries:string[]=[]
  const provider=deepseek(()=>'test',async(_,init)=>{
    queries.push(JSON.parse(String(init?.body)).query)
    return Response.json({results:entries})
  })
  let invalid=false
  const review=reviewer({infer:async()=>({results:['unrelated','relevant','uncertain','relevant','relevant']
    .map((verdict,id)=>({id:invalid?0:id,verdict,reason:'判定理由'}))})})
  const app=discovery(store,db,collection(store,async()=>{throw Error()},db),[{provider,daily:9,review}])
  const data=await app.action({action:'search',term:'skydive',contextId:'desktop'})
  assert('result' in data)
  assert.deepEqual(data.result?.counts,{reviewed:10,relevant:6,unrelated:2,uncertain:2,unavailable:0})
  assert.match(queries[0],/桌面智能体/)
  assert.match(queries[1],/computer use/)
  assert.deepEqual(data.candidates.map(c=>c.title).sort(),[entries[1].title,entries[3].title].sort())
  invalid=true
  const failed=await app.search('skydive','desktop')
  assert.equal(failed?.counts.unavailable,10)
  assert.equal(app.state().candidates.length,0)
  const noBudget=await app.search('skydive')
  assert.equal(noBudget?.counts.unavailable,5)
  assert.equal(queries.length,5)
  assert.equal(app.state().candidates.length,0)
  assert.match(queries[4],/科技产品/)
})
