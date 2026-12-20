import MarkdownIt from 'markdown-it'
import type { Article } from '../application/read.ts'
import type { View } from '../domain/report.ts'
import type { Routes } from './routes.ts'
import { icon } from './ui.ts'

const md = new MarkdownIt({html:false}).disable('image')
md.validateLink = href => /^https?:\/\/[^/]/i.test(href)
md.renderer.rules.link_open = (tokens,i,opts,env,self) => {
  const t = tokens[i]
  const href = t.attrGet('href')!
  if (!env.internal.has(href)) {
    t.attrSet('target','_blank')
    t.attrSet('rel','noopener noreferrer')
  }
  return self.renderToken(tokens,i,opts)
}
md.renderer.rules.table_open = () => '<div class="scroll-table" tabindex="0"><table>'
md.renderer.rules.table_close = () => '</table></div>'

export function publicMarkdown(a:Article,view:View,paths:Routes) {
  return a[view]
    .replace(/\[([^\]]+)\]\(brief\.json\)/g,'$1（内部记录）')
    .replaceAll('brief.json','内部证据记录')
    .replaceAll('](02-ai.md)',']('+paths.link(a.info,'ai')+')')
    .replaceAll('](01-human.md)',']('+paths.link(a.info)+')')
}
export function renderArticle(a:Article,view:View,paths:Routes) {
  const src = publicMarkdown(a,view,paths)
  const env = {internal:new Set([paths.link(a.info), paths.link(a.info,'ai')])}
  const tokens = md.parse(src,env)
  // A standalone paragraph containing only related links becomes a shortcut row.
  for (const [n,t] of tokens.entries()) {
    if (t.type!=='inline' || tokens[n-1]?.type!=='paragraph_open' || !t.children) continue
    if (!/^(\[[^\]]+\]\([^)]+\)(\s*·\s*)?){2,}$/.test(t.content.trim())) continue
    tokens[n-1].attrSet('class','shortcuts')
    for (const c of t.children) {
      if (c.type==='text' && c.content.trim()==='·') c.content=''
      if (c.type==='link_open') c.attrSet('class','shortcut')
    }
  }
  return md.renderer.render(tokens,md.options,env).replace(/<a href="[^"]+" class="shortcut"[^>]*>/g,
    tag=>tag+icon(tag.includes('youtube.com')?'Play':tag.includes('_blank')?'ArrowUpRight':'FileText',14))
}
