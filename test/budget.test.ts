import test from 'node:test'
import assert from 'node:assert/strict'
import {configStore} from '../src/adapters/configStore.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {deepseek,github} from '../src/adapters/search.ts'
import {budget} from '../src/application/budget.ts'
import {discovery} from '../src/application/discovery.ts'
import {collection,UpstreamError} from '../src/application/collection.ts'

function setup(){
  const versions=configStore(':memory:',seed),journal=sqliteJournal(':memory:')
  let now=Date.parse('2026-12-20T00:00:59Z')
  const clock=()=>now
  const meter=budget(versions,journal,clock)
  const collector=collection(versions,async()=>{throw Error('no feeds')},journal,clock)
  return {versions,journal,clock,collector,meter,advance:(ms:number)=>{now+=ms},close(){versions.close();journal.close()}}
}
const plan={query:'fixture',language:'*',page:1,sort:'stars'}
const ok=()=>Response.json({items:[]})

test('unlimited backend ignores legacy 24, counts search, review and inference, rejects UI caps',async t=>{
  const x=setup()
  t.after(x.close)
  x.versions.append({...x.versions.get(),revision:2,limits:{deepseek:24}},'legacy')
  for(let i=0;i<24;i++)x.journal.reserve('deepseek','2026-12-20',24)
  const provider=deepseek(()=>'fake',async()=>Response.json({results:[{title:'Orbit',url:'https://example.org/project'}]}))
  const b={provider,daily:null,review:async()=>[]}
  const app=discovery(x.versions,x.journal,x.collector,[b],x.clock)
  await app.search('Orbit')
  assert.equal(app.state().providers[0].used,28)
  assert.equal(app.state().providers[0].daily,null)
  await x.meter.search(b).search(plan)
  await x.meter.model(b,{infer:async()=>true}).infer({text:'',instruction:'',schema:{}},new AbortController().signal)
  assert.equal(app.state().providers[0].used,30)
  await assert.rejects(app.action({action:'limit',id:provider.id,revision:2,limit:1}),/配额范围/)
})

test('public repository cache shares concurrent and completed calls, and token mode refreshes',async t=>{
  const x=setup()
  t.after(x.close)
  let token='',calls=0,pending=0
  const provider=github(()=>token,async(_,init)=>{
    assert.equal(pending++,0)
    calls++
    assert.equal(new Headers(init?.headers).has('authorization'),!!token)
    await Promise.resolve()
    pending--
    return Response.json({items:[{private:true,full_name:'private/secret',html_url:'https://github.com/private/secret'}]})
  },x.clock)
  const b={provider,daily:120}
  const a=x.meter.search(b),other=x.meter.search(b)
  assert.equal(x.meter.status(b).perMinute,8)
  const rows=await Promise.all([a.search(plan),other.search(plan),a.search({...plan,page:2})])
  assert.deepEqual(rows,[[],[],[]])
  await a.search(plan)
  assert.equal(calls,2)
  assert.equal(x.meter.status(b).used,2)
  x.advance(60001)
  await a.search(plan)
  token='fake'
  await a.search(plan)
  assert.equal(calls,4)
  assert.equal(x.meter.status(b).perMinute,24)
  assert.equal(x.meter.status(b).authenticated,true)
})

test('rolling minute is shared across a clock boundary, no extra charge on refusal',async t=>{
  const x=setup()
  t.after(x.close)
  const b={provider:github(()=>'',async()=>ok(),x.clock),daily:120}
  for(let page=1;page<=8;page++)await x.meter.search(b).search({...plan,page})
  x.advance(2000)
  await assert.rejects(x.meter.search(b).search({...plan,page:9}),/分钟配额/)
  assert.equal(x.meter.status(b).used,8)
  assert.equal(x.meter.status(b).retryAt,x.clock()+58000)
  x.advance(58000)
  await x.meter.search(b).search({...plan,page:9})
  assert.equal(x.meter.status(b).used,9)
})

test('respect success exhaustion, reset and retry-after, share cooldown with research and survive new adapter',async t=>{
  const x=setup()
  t.after(x.close)
  let calls=0
  const call=async()=>{
    calls++
    const headers={'x-ratelimit-remaining':'0','x-ratelimit-reset':String(x.clock()/1000+12)}
    if(calls===1)return Response.json({items:[]},{headers})
    if(calls===2)return new Response('rate limit exceeded',{status:403,headers:{...headers,'retry-after':'30'}})
    return ok()
  }
  const b={provider:github(()=>'',call,x.clock),daily:120}
  const app=discovery(x.versions,x.journal,x.collector,[b],x.clock,undefined,undefined,undefined,x.meter)
  const result=await app.search('Orbit')
  assert.equal(calls,1)
  assert.match(result!.issues.join(' '),/限流/)
  assert.equal(x.meter.status(b).retryAt,x.clock()+12000)
  x.advance(12000)
  await assert.rejects(x.meter.search(b).search(plan),/403/)
  const replacement=budget(x.versions,x.journal,x.clock).search({...b,provider:github(()=>'',call,x.clock)})
  await assert.rejects(replacement.search(plan),e=>e instanceof UpstreamError&&e.retryMs===30000)
  assert.equal(calls,2)
  x.advance(30000)
  await replacement.search(plan)
  assert.equal(calls,3)
})

test('secondary throttling backs off while ordinary 403 permission failures do not retry',async()=>{
  let now=0
  const provider=github(()=>'',async()=>new Response('secondary rate limit',{status:403}),()=>now)
  for(const ms of [60000,120000]){
    await assert.rejects(provider.search(plan),e=>e instanceof UpstreamError&&e.retryMs===ms)
    now+=ms
  }
  const forbidden=github(()=>'',async()=>new Response('forbidden',{status:403}))
  await assert.rejects(forbidden.search(plan),e=>e instanceof UpstreamError&&e.retryMs===0)
  const throttled=github(()=>'',async()=>new Response('',{status:429,headers:{'retry-after':'9'}}),()=>now)
  await assert.rejects(throttled.search(plan),e=>e instanceof UpstreamError&&e.retryMs===9000)
})
