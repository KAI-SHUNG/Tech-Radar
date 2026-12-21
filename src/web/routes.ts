import type { Summary, View } from '../domain/report.ts'

type Key = Pick<Summary,'reportId'|'revision'>
const segment = encodeURIComponent

export function routes(base: string, audience:'local'|'public'='local') {
  const url = new URL(base)
  if (!['http:', 'https:'].includes(url.protocol) || url.search || url.hash || url.username || url.password)
    throw new Error('Invalid webBaseUrl')
  const prefix = url.pathname.replace(/\/+$/, '') + '/'
  const library = prefix + 'reports'
  const version = (r: Key, view: View = 'human') =>
    library + '/' + segment(r.reportId) + '/revisions/' + segment(r.revision) + (view === 'ai' ? '/ai' : '')
  return {
    audience,prefix, library, search:prefix+'api/search', settings:prefix+'settings',config:prefix+'api/config',origin: url.origin,
    monitor:prefix+'discover',activity:prefix+'api/discover',
    asset: (file:string) => prefix + 'assets/' + segment(file),
    version,
    link: (r:Key, view?:View) => url.origin + version(r,view),
    preview: (r:Key) => version(r)+'?preview=1',
    download: (r:Key,view:View) => version(r,view) + '.md',
    parse(path: string) {
      if (path === prefix || path === library || path === library + '/') return {kind:'list'} as const
      if (!path.startsWith(library + '/')) return
      const match = /^([a-zA-Z0-9_-]+)(?:\/revisions\/([a-zA-Z0-9_-]+)(\/ai)?(\.md)?)?$/.exec(path.slice(library.length + 1))
      if (!match) return
      return { kind:'article', id:match[1], revision:match[2] || undefined, view:match[3]?'ai':'human', download:!!match[4] } as const
    }
  }
}
export type Routes = ReturnType<typeof routes>
