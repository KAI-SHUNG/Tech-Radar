import {test} from 'node:test'
import assert from 'node:assert/strict'
import { samples } from '../src/adapters/samples.ts'
import { memoryIndex } from '../src/adapters/memory.ts'
import { reader } from '../src/application/read.ts'
import { routes } from '../src/web/routes.ts'
import { page } from '../src/web/page.ts'

for(const prefix of ['/','/radar/'])test('read, switch, export and isolate '+prefix,()=>{
  const data=samples(), read=reader(memoryIndex(data))
  const paths=routes('http://localhost:7891'+prefix)
  const human=paths.version(data[0]), ai=paths.version(data[0],'ai')
  assert.equal(human,prefix+'reports/skydive/revisions/skydive-20261219-r3')
  assert.equal(page(read,paths,paths.library+'/skydive').status,200)
  assert(page(read,paths,human).html?.includes('http://localhost:7891'+ai))
  assert(page(read,paths,ai).html?.includes('ActionCoordinator'))
  for(const p of [human,ai]){
    const result=page(read,paths,p+'.md')
    assert(result.markdown?.startsWith('# Skydive'))
    assert(!result.markdown?.includes('brief.json'))
  }
  for(const path of ['docs/ROADMAP.md','reports/skydive/revisions/no','reports/skydive/brief.json'])
    assert.equal(page(read,paths,prefix+path).status,404)
})

test('raw HTML, remote images and unsafe links stay inert',()=>{
  const data=samples()
  data[0].human='<script>alert(0)</script>\\n\\n[x](javascript:alert) ![test](https://example.com/tracker)'
  const html=page(reader(memoryIndex(data)),routes('http://localhost'),'/').html!
  assert(!html.includes('<script>') && !html.includes('href="javascript:') && !html.includes('<img'))
})
