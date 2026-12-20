import {priorities,type ReportPair, type Summary} from './report.ts'

const identifier = /^[a-zA-Z0-9_-]+$/

export function validatePair(p:ReportPair) {
  for (const value of [p.reportId,p.revision,p.evidenceRevision,p.projectId,p.configRevision,
    p.name,p.title,p.topic,p.source,p.body,p.human,p.ai,p.generatedAt,p.checked]) {
    if (typeof value !== 'string' || !value.trim()) throw Error('Incomplete report pair')
  }
  if(!identifier.test(p.reportId) || !identifier.test(p.revision) ||
    !priorities.includes(p.priority) || !['orbit','pointer','sound','layers'].includes(p.symbol)
    || !Number.isFinite(Date.parse(p.generatedAt)) || !/^\d{4}-\d\d-\d\d$/.test(p.checked))
    throw Error('Invalid report metadata')
  const metadata = p.ai.match(/```json\s*([\s\S]*?)```/)?.[1]
  const ai = metadata && JSON.parse(metadata)
  if(!ai || ai.projectId!==p.projectId || ai.evidenceRevision!==p.evidenceRevision ||
    ai.asOf!==p.checked || !p.human.includes('`'+p.evidenceRevision+'`'))
    throw Error('Evidence revision mismatch')
}

export function message(r:Summary) {
  return {title:`[${r.priority}] ${r.title}`, body:r.body}
}
