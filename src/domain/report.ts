export const priorities = ['P0', 'P1', 'P2'] as const
export type Priority = typeof priorities[number]
export type View = 'human' | 'ai'
export type Summary = {
  reportId: string
  revision: string
  projectId: string
  evidenceRevision: string
  configRevision: string
  generatedAt: string
  checked: string
  name: string
  topic: string
  source: string
  priority: Priority
  title: string
  body: string
  symbol: 'orbit' | 'pointer' | 'sound' | 'layers'
  sample: boolean
}
export type ReportPair = Summary & {
  human: string
  ai: string
}

export function summary({human, ai, ...info}: ReportPair): Summary {
  return info
}
