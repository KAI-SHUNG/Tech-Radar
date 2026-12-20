import { priorities, type Summary, type View } from '../domain/report.ts'
import type { Routes } from './routes.ts'
import { esc,icon } from './ui.ts'

const symbols = { orbit:'Orbit', pointer:'MousePointer2', sound:'AudioLines', layers:'Layers' } as const

export function library(all:Summary[], selected:Summary | undefined, paths:Routes) {
  const topics = [...new Set(all.map(r=>r.topic))]
  return `<aside id="library">
    <div class="list-head"><h2>报告库 <small>${all.length}</small></h2>
    <label class="topics">${icon('ListFilter')}<span id="topic-name">全部主题</span>${icon('ChevronDown',14)}
    <select aria-label="筛选主题" id="topic"><option value="">全部主题</option>
      ${topics.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label></div>
    <label class="search">${icon('Search',18)}<input type="search" id="q" data-url="${esc(paths.search)}" placeholder="搜索库内报告与正文…" aria-label="搜索报告"><kbd>/</kbd></label>
    <div id="search-status" role="status" hidden></div>
    <div class="filters" aria-label="筛选优先级">${['',...priorities].map(p=>
      `<button data-priority="${p}" aria-pressed="${!p}">${p ? `<i class="dot ${p}"></i>${p}` : '全部'}</button>`).join('')}</div>
    <div id="results">${all.map(r=>`<a class="card" data-rank="${r.priority}" data-topic="${esc(r.topic)}"
        data-id="${r.reportId}" data-version="${r.revision}"
        href="${paths.version(r)}" ${selected?.reportId===r.reportId?'aria-current="page"':''}>
        <div class="card-title"><span class="symbol ${r.symbol}">${icon(symbols[r.symbol],20)}</span>
          <div><strong>${esc(r.name)}</strong><span>${esc(r.source)}${r.sample?' · 示例':' · 自动调研'}</span></div>
          <b class="badge ${r.priority}">${r.priority}</b></div>
        <p>${esc(r.body)}</p><small class="match" hidden></small>
        <div class="foot"><span>${esc(r.topic)}</span><time>${esc(r.checked.replaceAll('-','.'))}</time></div>
    </a>`).join('')}</div>
    <div id="empty" hidden>未找到匹配的报告<button id="clear">清除筛选</button></div>
  </aside>`
}

export function banner(r:Summary) {
  return `<div class="cover ${r.symbol}">
    <canvas aria-hidden="true" id="terrain"></canvas>
    <div class="cover-copy">
      <div class="eyebrow"><b class="badge ${r.priority}">${r.priority}</b>${esc(r.topic)}</div>
      <div class="product">${esc(r.name)}</div>
      <div class="byline">${esc(r.source)} <i></i> ${icon('CalendarDays',15)} ${esc(r.checked.replaceAll('-','.'))} <i></i> ${r.sample?'示例报告':'自动调研初报'}</div>
    </div>
  </div>`
}

export function actions(r:Summary,view:View,paths:Routes) {
  return `<div class="toolbar"><nav>
    <a href="${paths.version(r)}" ${view==='human'?'aria-current="page"':''}>${icon('BookOpen',18)}决策报告</a>
    <a href="${paths.version(r,'ai')}" ${view==='ai'?'aria-current="page"':''}>${icon('Braces',18)}AI 实施规格</a>
  </nav><div class="actions">
    <button data-copy="${esc(paths.link(r,view))}" title="复制链接" aria-label="复制链接">${icon('Link2')}<span>复制链接</span></button>
    <a href="${paths.download(r,view)}" title="导出 Markdown" aria-label="导出 Markdown" download>${icon('Download')}<span>导出 MD</span></a>
  </div></div>`
}
