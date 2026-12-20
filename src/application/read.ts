import { summary } from '../domain/report.ts'
import { message } from '../domain/publication.ts'
import type { ReportPair, Summary } from '../domain/report.ts'

export interface ReportIndex {
  latest(): Summary[]
  history(id: string): Summary[] // newest first
  get(id: string, revision: string): ReportPair | undefined
}

export function reader(index: ReportIndex, notice: (row:Summary)=>ReturnType<typeof message>|undefined = message) {
  return {
    list: () => index.latest(),
    search(query:string) {
      const q=query.trim().toLowerCase()
      if(!q)return []
      return index.latest().flatMap(r=>{
        const pair=index.get(r.reportId,r.revision)
        if(!pair)return []
        const fields=[[r.name,r.title,r.body,r.source,r.topic].join(' '),pair.human,pair.ai]
        const match=fields.findIndex(value=>value.toLowerCase().includes(q))
        if(match<0)return []
        const value=fields[match]
        const at=value.toLowerCase().indexOf(q)
        return [{revision:r.revision,id:r.reportId,field:['摘要','决策报告','AI 实施规格'][match],
          excerpt:value.slice(Math.max(0,at-16),at+Math.min(70,q.length+34)).replace(/[*#`]/g,'')}]
      })
    },
    open(id: string, revision?: string) {
      const versions = index.history(id)
      const selected = revision ?? versions[0]?.revision
      if (!selected || !versions.some(r => r.revision === selected)) return
      const pair = index.get(id, selected)
      if (pair) return { info: summary(pair), versions, human: pair.human, ai: pair.ai, notice:notice(pair) }
    }
  }
}
export type Reader = ReturnType<typeof reader>
export type Article = NonNullable<ReturnType<Reader['open']>>
