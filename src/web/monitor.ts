import type {Routes} from './routes.ts'
import {esc} from './ui.ts'
import {layout} from './page.ts'
export function monitorPage(paths:Routes){
  return layout(paths,'发现',`<main id="monitor" data-api="${esc(paths.activity)}">
  <div class="heading"><h1>发现</h1><a href="${paths.settings}">管理主题与来源 →</a></div>
  <section id="automatic" hidden></section>
  <section class="lookup">
    <div class="heading"><input id="term" type="search" aria-label="主动搜索" placeholder="想追踪什么产品或能力？" maxlength="100"><button id="search">联网搜索</button></div>
    <input id="intent" aria-label="检索意图" placeholder="可以只写意图 · 描述想找的场景、技术或限制" maxlength="200">
    <div class="station"><label>检索语言 <input id="languages" aria-label="检索语言" maxlength="80"></label>
    <button id="open-search" hidden>无关键词发现</button></div>
    <p>联网搜索按语言生成查询，规划、网页检索和审查可能分别计费，仓库单独检索。无关键词发现只按订阅主题筛选公开条目，每批最多 60 条、1 次模型调用，不自动调研。</p>
    <div id="suggestions"></div>
    <details><summary>搜索服务与配额</summary><p id="providers"></p><p>按 UTC 自然日统计请求。网页检索和相关性审查分别计费，不限次的服务仍可能产生费用。点击评审时，最多提交 12 条公开证据节选，使用一次模型调用。</p><div id="limits"></div></details>
  </section>
  <div id="status" role="status"></div>
  <div id="query-report"></div>
  <section><details id="feed"><summary>全球来源 · 原始条目</summary>
    <p class="muted">显示各公开来源最近成功返回的条目，未经过模型评审。社区时间为发帖时间。可在雷达设置 → 信息来源 → 全球来源模板添加。</p>
    <div id="streams"></div></details></section>
  <section id="studies" hidden></section>
  <section><div class="heading"><h2 id="total">候选项目</h2><input id="filter" type="search" placeholder="筛选已发现项目、仓库或主题" aria-label="本地筛选"></div>
  <div id="scope" role="group" aria-label="筛选候选">
  <button data-scope="all">全部</button><button data-scope="quick" hidden>本次检索</button><button data-scope="reviewed">相关性通过</button><button data-scope="judged">已评审</button><button data-scope="saved">已选入</button>
  </div><div id="candidates"></div></section>
  <section><div class="heading"><h2>来源健康</h2><button id="poll">立即检查</button></div><div id="sources"></div></section>
  <section><h2>最近运行</h2><div id="logs"></div></section>
  </main>`,'monitor')
}
