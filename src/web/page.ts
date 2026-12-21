import type { Reader } from '../application/read.ts'
import type { View } from '../domain/report.ts'
import { renderArticle, publicMarkdown } from './markdown.ts'
import { library, banner, actions } from './library.ts'
import type { Routes } from './routes.ts'
import { esc, icon } from './ui.ts'
import { preview, versions } from './preview.ts'

export function layout(paths:Routes, title:string, content:string, mode:string) {
  return `<!DOCTYPE html>
  <html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(title)} · Tech Radar</title>
  <link rel="stylesheet" href="${paths.asset('style.css')}"><link rel="stylesheet" href="${paths.asset('article.css')}">
  <link rel="stylesheet" href="${paths.asset('preview.css')}">
  <link rel="stylesheet" href="${paths.asset('settings.css')}">
  <script type="module" src="${paths.asset(mode==='settings'?'settings.js':mode==='monitor'?'monitor.js':'app.js')}"></script></head>
  <body class="${mode}">
    <header><div class="header-inner">
      <a class="brand" href="${paths.library}"><b>${icon('Radar',25)}</b>Tech Radar</a>
      <span class="separator"></span><a class="navlink" href="${paths.library}">${icon('Layers',18)}报告库</a>
      ${paths.audience==='public'?'<span class="local"><i></i>只读报告</span>':`
      <a class="discover-link" href="${paths.monitor}">发现</a>
      <a class="settings-link" href="${paths.settings}">${icon('Settings2',18)}雷达设置</a>
      <span class="local"><i></i>本地运行</span>`}
      ${mode==='index'||mode==='detail'?`<button class="show-preview" aria-haspopup="dialog">${icon('Bell')}通知预览</button>`:''}
    </div></header>
    ${content}
    <div id="toast" role="status"></div>
  </body></html>`
}

export function page(read:Reader,paths:Routes,path:string) {
  const route=paths.parse(path)
  const rows=read.list()
  const detail=route?.kind==='article'
  const view:View=detail ? route.view : 'human'
  const a=detail ? read.open(route.id,route.revision) :
    route && rows[0] ? read.open(rows[0].reportId) : undefined
  if (!a) return {status:404, html:layout(paths,'找不到报告',
    `<div class="not-found"><h1>找不到该报告或版本</h1><p>请确认链接是否完整，或从报告库重新选择。</p><a href="${paths.library}">返回报告库</a></div>`,'missing')}
  const r=a.info
  if(detail && route.download) return {status:200, markdown:publicMarkdown(a,view,paths), filename:`${r.reportId}-${r.revision}-${view}.md`}
  const content=`<div class="workspace">
    ${library(rows,r,paths)}
    <main><a class="back" href="${paths.library}">${icon('ChevronLeft')} 返回报告库</a>
    <section class="sheet" data-report="${esc(r.reportId)}" data-revision="${esc(r.revision)}" data-view="${view}">
      <div class="mast">${banner(r)}${versions(a,view,paths)}</div>
      ${actions(r,view,paths)}
      <article>${renderArticle(a,view,paths)}</article>
    </section></main>
  </div>${preview(a,paths)}`
  return {status:200,html:layout(paths,r.name,content,detail?'detail':'index')}
}
