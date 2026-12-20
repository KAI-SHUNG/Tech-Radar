import type { Article } from '../application/read.ts'
import type { View } from '../domain/report.ts'
import type { Routes } from './routes.ts'
import { icon,esc } from './ui.ts'

export function versions(a:Article,view:View,paths:Routes) {
  const latest=a.versions[0], current=a.info
  const isLatest=latest.revision===current.revision
  return `<details class="versions">
    <summary>${icon('History',15)}${isLatest?'最新版本':'历史版本'}${icon('ChevronDown',14)}</summary>
    <div class="version-list">
    ${a.versions.map((r,i)=>`<a href="${paths.version(r,view)}" ${r.revision===current.revision?'aria-current="true"':''}>
      <strong>${esc(r.checked)} · ${i===0?'最新':'历史'}</strong>
      ${r.revision===current.revision?icon('Check',15):''}
      <small>${esc(r.revision)}</small>
    </a>`).join('')}
    </div>
  </details>${isLatest?'':`<div class="update">正在阅读历史版本
    <a href="${paths.version(latest,view)}">已有新版 ${icon('ArrowUpRight',15)}</a></div>`}`
}

export function preview(a:Article,paths:Routes){
  const r=a.info
  const link=esc(paths.link(r))
  return `<dialog id="preview" aria-labelledby="preview-title"><div class="preview-inner">
    <div class="preview-head"><h2 id="preview-title">通知预览</h2>
      <button id="close" aria-label="关闭">${icon('X',20)}</button></div>
    <p>仅本地预览，不会发送至外部通道。</p>
    ${a.notice ? `<a class="notification" href="${link}">
      <div>${icon('Radar',19)} Tech Radar <small>${esc(r.checked)}</small></div>
      <strong>${esc(a.notice.title)}</strong><p>${esc(a.notice.body)}</p>
      <span>${link}</span></a>
    <div class="preview-actions">
      <button data-copy="${link}">${icon('Link2')} 复制文档地址</button>
      <a href="${link}">打开报告 ${icon('ArrowUpRight')}</a>
    </div><div id="feedback" role="status"></div>`:'当前版本尚未发布'}
  </div></dialog>`
}
