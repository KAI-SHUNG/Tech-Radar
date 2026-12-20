import {github} from '../src/adapters/search.ts'
import {topicDefaults} from '../src/domain/topics.ts'
import {rank} from '../src/domain/ranking.ts'
import {writeFileSync} from 'node:fs'
import {environment} from '../src/adapters/environment.ts'
const env=environment()
const provider=github(()=>env.value('GITHUB_TOKEN'))
const term='Skydive'
const plans=provider.plans({term,after:new Date(Date.now()-604800000).toISOString().slice(0,10),exclude:[],languages:['en']})
const samples=[]
for(const plan of plans){
  const rows=await provider.search(plan)
  if(plan===plans[0]){
    const more=provider.expand?.(term,rows)
    if(more)plans.push(more)
  }
  console.log(plan.query,plan.page,rows.length)
  samples.push(...rows.map((r,i)=>({...r,text:r.text.slice(0,160),rank:i+1,run:{...plan,topicId:'quick',term,label:provider.name,revision:1}})))
}
const cfg={topics:[{...topicDefaults,id:'quick',includeAny:[term]}],sources:[],bindings:[]}
const results=rank(cfg,samples.map((r,i)=>({...r,key:String(i),seen:0,observed:0,baseline:false})))
for(const name of ['walidboulanouar/freefall','lymvista/DeskDive','colonelpanic8/freefall']){
  const pos=results.findIndex(c=>c.title===name)
  console.log(name,'raw',samples.find(r=>r.title===name)?.rank,'candidate',pos+1)
}
if(process.argv.includes('--snapshot'))writeFileSync('test/recall.json',JSON.stringify(samples.filter(s=>s.rank<=15),null,2)+'\n')
