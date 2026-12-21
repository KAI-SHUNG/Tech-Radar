import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog as drafts} from '../src/adapters/catalog.ts'
import {repositoryEndpoint} from '../src/adapters/search.ts'
import {streamAdapter} from '../src/adapters/streams.ts'
import {sourceAdapter} from '../src/adapters/source.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {source,type Source} from '../src/domain/sources.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {collection,type Reader} from '../src/application/collection.ts'
import type {SearchProvider} from '../src/application/searchPorts.ts'

const denied=():never=>{throw Error('unexpected credentials')}
const catalog=drafts(repositoryEndpoint)
const repos:SearchProvider={id:'fixture',name:'fixture',endpoint:repositoryEndpoint,ready:()=>true,plans:()=>[],search:async()=>[]}
const adapter=(read:Reader)=>streamAdapter(sourceAdapter(read,denied),read,denied,repos)
const pick=(type:string):Source=>source('fixture',catalog.find(s=>s.adapter===type)!,[])
const hn='<table><tr class="athing submission" id="712"><td class="titleline"><a href="https://example.org/app">Show HN: Lens</a></td></tr>'+
  '<tr><td><a href="user?id=ada">ada</a><span class="age" title="2026-12-20T02:00:00 123"></span></td></tr>'+
  '<tr class="athing" id="713"><td class="titleline"><a href="javascript:void(0)">bad</a></td></tr>'+
  '<tr></tr><tr class="athing" id="714"><td class="titleline"><a href="item?id=714">Show HN: Echo</a></td></tr></table>'

test('template drafts validate and HN rows retain independent links, timestamps and discussion',async()=>{
  catalog.forEach((s,i)=>source(String(i),s,[]))
  const client=adapter(async address=>({address,body:hn,cursor:{etag:'one'}}))
  const {entries}=await client(pick('hn'),{})
  assert.equal(entries.length,2)
  assert.equal(entries[0].author,'ada')
  assert.equal(entries[0].published,'2026-12-20T02:00:00.000Z')
  assert.equal(entries[0].url,'https://example.org/app')
  assert.equal(entries[0].discussion,'https://news.ycombinator.com/item?id=712')
  assert.equal(entries[1].url,'https://news.ycombinator.com/item?id=714')
  await assert.rejects(adapter(async address=>({address,body:'<html>login</html>',cursor:{}}))(pick('hn'),{}),/未识别/)
})

test('recent source snapshot survives replay, 304 and outage, disappears on pause or address change',async t=>{
  const s=pick('hn'),cfg=configStore(':memory:',{...seed,sources:[s],bindings:[{...seed.bindings[0],sourceId:s.id}]})
  const journal=sqliteJournal(':memory:')
  t.after(()=>{cfg.close();journal.close()})
  let count=0
  const app=collection(cfg,adapter(async(address,cursor)=>{
    if(count++)assert.equal(cursor.etag,'one')
    if(count===3)throw Error('offline')
    return {address,body:hn,unchanged:count===4,cursor:{etag:'one'}}
  }),journal)
  for(const status of ['建立基线','无更新','失败','无更新']){
    await app.poll(true)
    assert.equal(app.state().feed[0].entries.length,2)
    assert.equal(app.state().feed[0].state,status)
    assert.equal(journal.evidence().length,2)
  }
  const current=cfg.get()
  cfg.append({...current,revision:2,sources:[{...s,enabled:false}]},'pause')
  assert.equal(app.state().feed.length,0)
  cfg.append({...current,revision:3,sources:[{...s,endpoint:'https://example.org/show'}]},'change')
  assert.equal(app.state().feed.length,0)
})

test('an upgraded subscription refreshes missing lists once, including empty feeds',async t=>{
  const cfg=configStore(':memory:',seed),journal=sqliteJournal(':memory:')
  t.after(()=>{cfg.close();journal.close()})
  const cursors:unknown[]=[]
  const app=collection(cfg,async(s,cursor)=>{
    cursors.push(cursor)
    return {address:s.endpoint,cursor:{etag:'existing'},entries:[]}
  },journal)
  await app.poll(true)
  const last=journal.last
  journal.last=key=>({...last(key)!,hits:undefined})
  await app.poll(true)
  journal.last=last
  await app.poll(true)
  assert.deepEqual(cursors,[{},{},{etag:'existing'}])
})

test('models, trending, independent repository search and restricted timeline',async()=>{
  const client=adapter(async address=>({address,cursor:{},body:address.includes('/api/models')?
    JSON.stringify([{id:'a/m',createdAt:'2026-12-15',tags:['audio']},{private:true,id:'b/n'}]):
    '<article class="Box-row"><h2><a href="/maker/project"> maker / project </a></h2><p>description</p></article>'}))
  const models=await client(pick('models'),{})
  assert.equal(models.entries.length,1)
  assert.equal(models.entries[0].url,'https://huggingface.co/a/m')
  assert.equal((await client(pick('trending'),{})).entries[0].title,'maker/project')
  const plans:string[]=[]
  const fresh=streamAdapter(denied,denied,denied,{...repos,search:async p=>{plans.push(p.query);return []}},()=>Date.parse('2026-12-10T00:00Z'))
  await fresh(pick('newRepos'),{})
  assert.deepEqual(plans,['created:>=2026-12-09T00:00:00Z'])
  await assert.rejects(client({...pick('hn'),adapter:'posts'},{}),/授权/)
  const x=streamAdapter(denied,async(address,_,auth)=>{
    assert.equal(auth?.host,'api.x.com')
    return {address,body:'{"data":[{"id":"7","text":"Demo"}]}',cursor:{}}
  },()=>({host:'api.x.com',token:'fixture'}),repos)
  const result=await x({...pick('hn'),adapter:'posts',credentialRef:'test',endpoint:'https://api.x.com/2/users/8/tweets'}, {})
  assert.equal(result.entries[0].url,'https://x.com/i/status/7')
  assert(!JSON.stringify(result).includes('fixture'))
})
