import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {collection,UpstreamError,connection,type SourceAdapter} from '../src/application/collection.ts'
import {seed} from '../src/adapters/configSeed.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {parseSource} from '../src/adapters/source.ts'
import {publicAddress} from '../src/adapters/publicHttp.ts'

test('feed parsing, page normalization and public addresses',()=>{
  const url='https://example.org/news'
  assert.equal(parseSource('<rss><channel><item><title>News</title><link>/1</link><description>Text</description></item></channel></rss>',url,true)[0].url,'https://example.org/1')
  assert.equal(parseSource('<feed><entry><link href="/2"/><title>A</title></entry></feed>',url,true)[0].title,'A')
  assert.equal(parseSource('<main>one   two<script>random</script></main>',url,false)[0].text,'one two')
  for(const address of ['127.0.0.1','169.254.169.254','10.0.0.1','::1','::ffff:127.0.0.1'])assert(!publicAddress(address))
  assert(publicAddress('8.8.8.8'))
})
test('persistent outage from first check; prefer publication time and full body',async t=>{
  const db=sqliteJournal(':memory:'),versions=configStore(':memory:',seed)
  t.after(()=>{db.close();versions.close()})
  let now=0
  const app=collection(versions,async()=>{throw Error('offline')},db,()=>now)
  for(now=0;now<=600000;now+=300000)await app.poll()
  assert(app.state().sources[0].stale)
  const [entry]=parseSource('<feed><entry><id>A</id><updated>2026-05-01</updated><published>2026-04-02</published><summary>brief</summary><content>full</content></entry></feed>','https://example.org',true)
  assert.equal(entry.text,'full')
  assert.equal(entry.published,'2026-04-02T00:00:00.000Z')
})
test('shared job, baseline, replay, retries, restart and same-page updates',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'poll-'))
  const file=join(dir,'db')
  let db=sqliteJournal(file)
  const versions=configStore(':memory:',seed)
  t.after(()=>{db.close();versions.close();rmSync(dir,{recursive:true})})
  let n=0,now=1000000
  const adapter:SourceAdapter=async(s,cursor)=>{
    n++
    if(n>1)assert.equal(cursor.etag,'v1')
    if(n===3)throw new UpstreamError('429',700000)
    if(n===4)throw Error('offline')
    const entry={title:'news',text:n>4?'new':'old',url:s.endpoint}
    return {address:s.endpoint,entries:[entry,entry],cursor:{etag:'v1'}}
  }
  const app=collection(versions,adapter,db,()=>now)
  await Promise.all([app.poll(),app.poll()])
  assert.equal(n,1)
  assert.equal(db.evidence().length,1)
  assert(db.evidence()[0].baseline)
  now+=300000
  await app.poll()
  assert.equal(db.logs()[0].state,'无更新')
  await app.poll(true)
  assert.equal(db.logs()[0].state,'限流')
  db.close()
  db=sqliteJournal(file)
  const next=collection(versions,adapter,db,()=>now)
  await next.poll(true)
  assert.equal(n,3)
  now+=700001
  await next.poll()
  assert(next.state().sources[0].stale)
  await next.poll(true)
  assert.equal(db.evidence().length,2)
  assert.equal(db.evidence()[0].seen,1000000)
  assert.equal(db.logs()[0].state,'有更新')
  await connection(async s=>({address:s.endpoint,entries:[]}))(seed.sources[0])
  assert.equal(db.logs().length,5)
})
