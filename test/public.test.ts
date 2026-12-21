import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {samples} from '../src/adapters/samples.ts'
import {memoryIndex} from '../src/adapters/memory.ts'
import {reader} from '../src/application/read.ts'
import {routes} from '../src/web/routes.ts'
import {server} from '../src/web/server.ts'
import {mountProbe} from '../src/web/probe.ts'

for(const prefix of ['/','/news/'])test('public listener serves committed reports only '+prefix,async t=>{
  const paths=routes('https://news.example.org'+prefix,'public')
  const rows=samples()
  const probe=mountProbe(paths)
  probe.lookup=()=>{throw Error('Public request consulted unpublished drafts')}
  const site=server(reader(memoryIndex(rows)),paths,probe)
  site.listen(0,'127.0.0.1')
  await once(site,'listening')
  t.after(()=>site.close())
  const address=site.address()
  assert(address&&typeof address==='object')
  const request=(path:string,method='GET')=>fetch('http://127.0.0.1:'+address.port+path,
    {method,headers:{'x-radar-check':'fake'}})
  for(const path of [paths.library,paths.version(rows[0]),paths.version(rows[0],'ai')]){
    const response=await request(path)
    assert.equal(response.status,200)
    const html=await response.text()
    assert(html.includes(paths.link(rows[0])))
    assert(!html.includes('本地运行')&&!html.includes('settings-link')&&!html.includes('discover-link'))
  }
  for(const path of [paths.settings,paths.monitor,paths.activity,paths.config,paths.asset('monitor.js'),paths.asset('streams.js'),prefix+'.data/.env'])
    assert.equal((await request(path)).status,404)
  for(const path of [paths.config,paths.activity,paths.library])
    assert.equal((await request(path,'POST')).status,405)
  assert.equal((await request(paths.asset('app.js'))).status,200)
  assert.equal((await request(paths.download(rows[0],'ai'))).status,200)
  assert((await (await request(paths.search+'?q=skydive')).json()).length)
})
