import type { ReportIndex } from '../application/read.ts'
import { summary, type ReportPair } from '../domain/report.ts'

export function memoryIndex(pairs: ReportPair[]): ReportIndex {
  const ordered = [...pairs].sort((a,b) => b.generatedAt.localeCompare(a.generatedAt))
  const rows = ordered.map(summary)
  return {
    latest: () => rows.filter((r,i) => rows.findIndex(other=>other.reportId===r.reportId) === i),
    history: id => rows.filter(r => r.reportId === id),
    get: (id,revision) => ordered.find(p => p.reportId === id && p.revision === revision)
  }
}
