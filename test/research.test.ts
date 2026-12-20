import test from 'node:test'
import assert from 'node:assert/strict'
import {workStore,digest} from '../src/adapters/work.ts'
import {sqliteStore} from '../src/adapters/sqlite.ts'
import {research} from '../src/application/research.ts'
import {sections,type Lead} from '../src/domain/brief.ts'
import {axes} from '../src/domain/rubric.ts'
import {pageReader} from '../src/adapters/material.ts'
import {deepseekModel} from '../src/adapters/deepseekModel.ts'

const lead:Lead={name:'Orbit',publisher:'News',topic:'Tech',title:'Orbit launch',text:'New tool',url:'https://example.org/post',
  official:true,observed:1,config:2,reason:'新发布',origin:'feed'}
function fixture(){
  const db=workStore(':memory:'),reports=sqliteStore(':memory:')
  const answer={title:'Orbit 发布',body:'先评估关键差异',sections:Object.fromEntries(Object.keys(sections).map(k=>[k,{lines:[{text:'待确认',refs:[1]}]}])),
    ratings:Object.fromEntries(axes.flatMap(a=>a.criteria.map(([k])=>[k,{score:null,refs:[],reason:'缺少证据'}])))}
  const ports={db,reports,clock:()=>1000,digest,name:'fixture',authorize:()=>true,probe:async()=>{},
    model:{infer:async()=>answer},gather:async()=>({lead,queries:[],gaps:[],sources:[{...lead,kind:'订阅',checked:true}]})}
  return {ports,answer,close(){db.close();reports.close()}}
}
test('two providers one dossier; immutable revisions and no invented demo',async t=>{
  const {ports,answer,close}=fixture()
  t.after(close)
  const a=research(ports)
  const id=a.enqueue(lead,'event')
  assert.equal(id,a.enqueue(lead,'event'))
  await Promise.all([a.run(id),a.run(id)])
  const row=ports.reports.latest()[0]
  assert.equal(ports.reports.history(row.reportId).length,1)
  assert.match(ports.reports.get(row.reportId,row.revision)!.human,/未确认独立/)
  const other=deepseekModel(()=>'fake','fake',async()=>Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify(answer)}}]}))
  const b=research({...ports,model:other,clock:()=>2000})
  await b.run(b.enqueue(lead,'repeat'))
  assert.equal(b.records()[0].status,'unchanged')
  const c=research({...ports,model:other,clock:()=>3000,gather:async()=>({...await ports.gather(),sources:[{...lead,text:'changed',kind:'订阅',checked:true}]})})
  await c.run(c.enqueue(lead,'changed'))
  assert.equal(ports.reports.history(row.reportId).length,2)
  assert.match(ports.reports.get(row.reportId,c.records()[0].revision!)!.ai,/验收方法/)
})
test('cancel while mounting; late result cannot publish, retry with replacement model',async t=>{
  const {ports,close}=fixture()
  t.after(close)
  let id=''
  const app=research({...ports,probe:async()=>app.cancel(id)})
  id=app.enqueue(lead,'event')
  await app.run(id)
  assert.equal(ports.reports.latest().length,0)
  const replacement=research({...ports,name:'replacement'})
  replacement.cancel(id,true)
  await replacement.pump()
  assert.equal(ports.reports.latest().length,1)
})
test('extract embedded replay metadata, ignore unrelated links and preserve unknown scores',async t=>{
  const parse=pageReader(async address=>({address,body:'<main><p>'+('Text '.repeat(25))+'</p>'+
    '<a href="https://help.example.org/docs/tool">Support</a><a href="https://other.org/random">Other</a></main>'+
    '<script>'+JSON.stringify(JSON.stringify({videoEmbedUrl:'https://www.youtube.com/embed/abcdefghijk?autoplay=0'}))+'</script>'}))
  const page=await parse(lead.url)
  assert.deepEqual(page.links.map(m=>m.url),['https://www.youtube.com/watch?v=abcdefghijk','https://help.example.org/docs/tool'])
  const {ports,answer,close}=fixture()
  t.after(close)
  Object.assign(answer.ratings.verification,{score:0,reason:'无独立复测',refs:[1]})
  const app=research(ports)
  await app.run(app.enqueue(lead,'event'))
  const row=app.records()[0]
  assert.match(ports.reports.get(row.reportId,row.revision!)!.human,/独立验证 \| 20% \| 未知/)
})
test('invalid citations and no authorization fail closed',async t=>{
  const {ports,answer,close}=fixture()
  t.after(close)
  answer.sections.input.lines[0].refs=[9]
  const app=research(ports)
  await app.run(app.enqueue(lead,'event'))
  const blocked=research({...ports,authorize:()=>false})
  await blocked.run(blocked.enqueue(lead,'blocked'))
  assert.deepEqual(app.records().map(r=>r.status),['blocked','failed'])
  assert.equal(ports.reports.latest().length,0)
})
