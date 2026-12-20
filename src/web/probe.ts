import { randomUUID } from 'node:crypto'
import { reader } from '../application/read.ts'
import type { CheckMount } from '../application/publish.ts'
import { summary,type Summary } from '../domain/report.ts'
import type { Routes } from './routes.ts'

export async function readable(routes:Routes,row:Summary,key?:string){
  for(const view of ['human','ai'] as const){
    const response=await fetch(routes.link(row,view), {
      headers:key?{'x-radar-check':key}:{},signal:AbortSignal.timeout(5000),redirect:'error'
    })
    const html=await response.text()
    const marker=`data-report="${row.reportId}" data-revision="${row.revision}" data-view="${view}"`
    if (!response.ok || !html.includes(marker) || !/<article>\s*<h1>/.test(html))
      throw Error('Report view unavailable: '+view)
  }
  return true
}

// A short-lived probe can read exactly one proposed revision through the real HTTP
// handler. Public requests continue to read committed pairs throughout the check.
export function mountProbe(routes:Routes) {
  const staged = new Map<string,ReturnType<typeof reader>>()
  const check:CheckMount = async pair=>{
    const key = randomUUID()
    staged.set(key,reader({
      latest:()=>[summary(pair)],
      history:id=>id===pair.reportId?[summary(pair)]:[],
      get:(id,rev)=>id===pair.reportId && rev===pair.revision ? pair : undefined
    }))
    try {
      await readable(routes,pair,key)
    } finally { staged.delete(key) }
  }
  return {check, lookup:(key:string)=>staged.get(key)}
}
export type MountProbe = ReturnType<typeof mountProbe>
