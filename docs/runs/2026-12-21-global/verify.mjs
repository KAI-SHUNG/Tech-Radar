import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const {reference,shownew,show,selected,feeds,queries,columns}=JSON.parse(read('sample.json'))
const [header,...lines]=read('results.csv').trim().split(/\r?\n/)
assert.equal(header,columns.join(','))
const entries=lines.map(line=>{
  const fields=line.split(',')
  assert.equal(fields.length,columns.length)
  return Object.fromEntries(columns.map((label,i)=>[label,fields[i]]))
})
const count=rows=>new Set(rows).size
const raw=shownew.concat(show)
const overlap=ids=>reference.filter(([id])=>ids.includes(id)).length
assert.equal(count(reference.map(([id])=>id)),20)
assert(selected.every(id=>raw.includes(id)))
const success=feeds.filter(([,n])=>n>0)
console.log({sources:feeds.length,nonempty:success.length,entries:success.reduce((n,f)=>n+f[1],0),
  raw:raw.length,unique:count(raw),covered:overlap(raw),selected:selected.length,selectedReference:overlap(selected)})
const runs=Object.keys(queries).map(run=>{
  const rows=entries.filter(r=>r.run===run)
  const web=rows.filter(r=>r.verdict!=='independent')
  const relevant=web.filter(r=>r.verdict==='relevant')
  return {run,all:rows.length,web:web.length,unavailable:web.filter(r=>r.verdict==='unavailable').length,
    zh:relevant.filter(r=>r.language==='zh').length,en:relevant.filter(r=>r.language==='en').length,
    relevant:relevant.length,hosts:count(relevant.map(r=>r.host)),repos:count(relevant.map(r=>r.repo).filter(Boolean)),
    covered:reference.filter(([id,hash])=>rows.some(r=>Number(r.discussion)===id||r.urlHash===hash)).length}
})
console.table(runs)
