import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync,rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { samples } from '../src/adapters/samples.ts'
import { memoryIndex } from '../src/adapters/memory.ts'
import { sqliteStore } from '../src/adapters/sqlite.ts'
import { publish } from '../src/application/publish.ts'
import { reader } from '../src/application/read.ts'
import { page } from '../src/web/page.ts'
import { server } from '../src/web/server.ts'
import { routes } from '../src/web/routes.ts'
import { mountProbe } from '../src/web/probe.ts'

const data=samples()
const first=data.at(-1)!, latest=data[0]
const ok=async()=>{}

test('reject partial pairs, mismatches, overwritten revisions and unsuccessful probes',async t=>{
  const s=sqliteStore(':memory:')
  t.after(()=>s.close())
  await publish(s,ok,first)
  for (const invalid of [{...latest,ai:''},{...latest,human:''},{...latest,ai:first.ai},{...first,title:'changed'}])
    await assert.rejects(publish(s,ok,invalid))
  await assert.rejects(publish(s,async()=>{throw Error('mount failed')},latest))
  assert.equal(s.latest()[0].revision,first.revision)
  assert.equal(s.notice(latest),undefined)
  assert.equal(s.history(first.reportId).length,1)
})

test('persistent and in-memory adapters render identical HTML including migrated links',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'radar-test-'))
  const file=join(dir,'test.sqlite')
  let s=sqliteStore(file)
  t.after(()=>{s.close();rmSync(dir,{recursive:true})})
  for(const p of [...data].reverse())await publish(s,ok,p)
  s.close()
  s=sqliteStore(file)
  assert.equal(await publish(s,ok,latest),'unchanged')
  assert.equal(s.history('skydive').length,3)
  for(const prefix of ['','/radar/']){
    const paths=routes('http://localhost:8831'+prefix)
    for(const p of data)for(const view of ['human','ai'] as const){
      const path=paths.version(p,view)
      const actual=page(reader(s,s.notice),paths,path).html!
      assert.equal(actual,page(reader(memoryIndex(data)),paths,path).html)
      assert(actual.includes('href="'+paths.link(p)+'"'))
    }
  }
})

test('HTTP probe reads unpublished pair privately, verifies both views and rejects wrong prefix',async t=>{
  const s=sqliteStore(':memory:')
  const mount=routes('http://localhost/radar/')
  const staged=mountProbe(mount)
  const host=server(reader(s,s.notice),mount,staged)
  host.listen(0,'127.0.0.1')
  await once(host,'listening')
  t.after(()=>{host.close();s.close()})
  const addr=host.address()
  assert(addr && typeof addr==='object')
  const base='http://127.0.0.1:'+addr.port
  const correct=routes(base+'/radar')
  // Use the actual ephemeral origin for loopback requests.
  mount.link=correct.link
  await publish(s,staged.check,first)
  mount.link=routes(base+'/wrong').link
  await assert.rejects(publish(s,staged.check,latest))
  mount.link=correct.link
  await publish(s,async pair=>{
    await staged.check(pair)
    assert.equal((await fetch(correct.link(pair))).status,404)
    assert.equal(s.latest()[0].revision,first.revision)
  },latest)
  assert.equal((await fetch(correct.link(latest,'ai'))).status,200)
  assert.equal((await fetch(correct.link(first))).status,200)
  assert.equal(s.notice(latest)?.title,'[P0] '+latest.title)
})
