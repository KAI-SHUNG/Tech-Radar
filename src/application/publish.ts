import { isDeepStrictEqual } from 'node:util'
import type { ReportPair, Summary } from '../domain/report.ts'
import { validatePair, message } from '../domain/publication.ts'
import type { ReportIndex } from './read.ts'

export interface PublicationStore extends ReportIndex {
  commit(pair:ReportPair, notice:ReturnType<typeof message>, expectedRevision?:string):void
  notice(row:Summary): ReturnType<typeof message> | undefined
}

export type CheckMount = (candidate:ReportPair)=>Promise<void>

export async function publish(store:PublicationStore, check:CheckMount, input:ReportPair,active=()=>{}) {
  const pair=structuredClone(input)
  validatePair(pair)
  const previous = store.get(pair.reportId,pair.revision)
  if(previous){
    if (!isDeepStrictEqual(previous,pair)) throw Error('Immutable revision conflict')
    return 'unchanged'
  }
  const current=store.history(pair.reportId)[0]
  if(current && (current.projectId!==pair.projectId || Date.parse(pair.generatedAt)<=Date.parse(current.generatedAt)))
    throw Error('Conflicting or outdated publication')
  await check(pair)
  active()
  store.commit(pair,message(pair),current?.revision)
  return 'published'
}
