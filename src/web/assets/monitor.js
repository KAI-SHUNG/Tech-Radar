import {drawStreams} from './streams.js'
import {automation} from './automation.js'
import {assessment} from './assessment.js'
const root=document.querySelector('#monitor')
const api=root.dataset.api
const get=id=>document.getElementById(id)
function node(tag,text,style=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=style
  return el
}
const time=ms=>ms?new Date(ms).toLocaleString('zh-CN',{hour12:false}):'暂无'
let items=[],hits=new Set(),limit=15,pending=false
get('filter').value=new URLSearchParams(location.search).get('q')||''
const requested=new URLSearchParams(location.search).get('scope')
let scope=['reviewed','saved','judged'].includes(requested)?requested:'all'
let contextId
get('intent').oninput=()=>{contextId=undefined}
get('filter').oninput=()=>{limit=15;render()}
function render(){
  for(const button of get('scope').children)button.setAttribute('aria-pressed',String(button.dataset.scope===scope))
  const q=get('filter').value.toLowerCase().trim()
  const rows=items.filter(c=>{
    if(scope==='reviewed')return c.evidence.some(e=>e.review?.verdict==='relevant')
    if(scope==='saved')return c.chosen
    if(scope==='judged')return !!c.judgment
    return scope==='all'||c.evidence.some(e=>hits.has(e.key))
  })
    .filter(c=>!q||[c.title,c.url,...c.matches.map(m=>m.topic),...c.evidence.map(e=>e.title)].join(' ').toLowerCase().includes(q))
  get('total').textContent='候选项目 · '+rows.length
  const list=get('candidates')
  list.replaceChildren()
  if(!rows.length)list.append(node('p','暂无匹配候选。可手动搜索或检查下方运行记录。'))
  for(const [i,c] of rows.slice(0,limit).entries()){
    const card=node('div','','station candidate')
    const label=node('a',c.title)
    label.href=c.url
    label.target='_blank'
    label.rel='noopener noreferrer'
    const btn=node('button',c.chosen?'取消选入':'选入')
    btn.onclick=()=>{
      if(c.chosen||!canStudy||confirm('选入后自动补查公开资料并生成两份文档，可能产生 API 费用。继续吗？'))
        refresh({action:'select',id:c.id,chosen:!c.chosen})
    }
    card.append(node('strong','#'+(i+1)),label)
    if(!c.judgment){
      const judge=node('button','AI 评审 · 1 次')
      judge.onclick=()=>refresh({action:'judge',id:c.id})
      card.append(judge)
    }
    card.append(btn,
      node('p',c.judgment?.summary||c.summary),node('p',c.judgment?'模型摘要 · 仅依据送审材料':'待评审 · '+c.reproduction),
      node('p',c.matches.map(m=>m.topic+' / '+m.keyword+' · '+m.detail).join('　')))
    if(c.judgment)card.append(assessment(node,c.judgment))
    const details=node('details')
    details.append(node('summary','证据与排名 · '+c.evidence.length))
    for(const e of c.evidence){
      const r=e.run
      const link=node('a',e.title+' ↗')
      link.href=e.url
      link.target='_blank'
      link.rel='noopener noreferrer'
      details.append(link,node('p',[r.label,r.intent,r.query,r.language,r.planner,r.sort,r.page?'第 '+r.page+' 页':'','原始排名 '+e.rank,'v'+r.revision,e.baseline?'首次基线':''].filter(Boolean).join(' · ')),
        node('p','发布 '+(e.published||'未知')+' · 首次观测 '+time(e.seen)+' · 内容记录 '+time(e.observed)))
      if(e.review)details.append(node('p','模型审查 · '+e.review.reason))
    }
    card.append(details)
    list.append(card)
  }
  if(rows.length>limit){
    const more=node('button','加载更多')
    more.onclick=()=>{limit+=15;render()}
    list.append(more)
  }
}
get('scope').onclick=e=>{
  if(!e.target.dataset.scope)return
  scope=e.target.dataset.scope
  limit=15
  render()
}
let canStudy=false
function draw(data){
  get('open-search').hidden=!data.canOpen
  if(!get('languages').dataset.ready){
    get('languages').value=data.languages.join(', ')
    get('languages').dataset.ready='1'
  }
  drawStreams(get('streams'),data,node,time,id=>refresh({action:'open',id,contextId}))
  if(data.auto)automation(get('automatic'),data,node,refresh,time)
  canStudy=!!data.studies
  const tasks=get('studies')
  tasks.hidden=!data.studies?.length
  tasks.replaceChildren(node('h2','调研与更新'))
  const labels={queued:'排队',running:'正在调研',blocked:'阻塞',failed:'失败',published:'已发布',unchanged:'无变化',cancelled:'已取消'}
  for(const t of data.studies?.slice(0,15)||[]){
    const row=node('div','','station')
    row.append(node('strong',t.lead.name),node('span',labels[t.status]||t.status),node('span',t.detail))
    if(t.url){
      const link=node('a','阅读报告 →')
      link.href=t.url
      const preview=node('a','通知预览')
      preview.href=t.preview
      row.append(link,preview)
      if(data.studies.find(r=>r.reportId===t.reportId)===t){
        const check=node('button','立即补查')
        check.onclick=()=>{if(confirm('重新读取公开证据？会使用搜索和模型 API。'))refresh({action:'recheck',revision:data.revision,id:t.id})}
        row.append(check)
      }
    }else{
      const cancel=['running','queued'].includes(t.status)
      const b=node('button',cancel?'取消':'重试')
      b.onclick=()=>refresh({action:cancel?'cancel':'resume',id:t.id})
      row.append(b)
    }
    row.append(node('p',[t.lead.publisher,t.lead.topic,t.lead.baseline?'首次基线':'',t.lead.reason,time(t.at)].filter(Boolean).join(' · ')))
    tasks.append(row)
  }
  const suggestions=get('suggestions')
  suggestions.replaceChildren()
  if(data.topics.length)suggestions.append(node('small','沿用关注规则'))
  for(const t of data.topics){
    const b=node('button',t.name)
    b.onclick=()=>{contextId=t.id;get('intent').value=t.name;get('languages').value=t.languages.join(', ');get('intent').focus()}
    suggestions.append(b)
  }
  get('providers').replaceChildren()
  for(const p of data.providers){
    const auth=p.authenticated===undefined?'':p.authenticated?'已配置令牌':'匿名访问'
    const limit=p.daily===null?'本地不限次':'本地每日上限 '+p.daily
    const phase=p.daily===0?'已关闭':p.blocked?'未配置审查':!p.ready?'缺少密钥':p.manualOnly?'常规检索仅手动':''
    get('providers').append(node('span',[p.name,auth,limit,'今日已用 '+p.used+' 次',p.perMinute?'每分钟最多 '+p.perMinute+' 次':'',phase,
      p.retryAt?'可重试时间 '+time(p.retryAt):''].filter(Boolean).join(' · ')),node('br'))
  }
  get('limits').replaceChildren()
  for(const p of data.providers){
    if(p.max===null||p.max===0)continue
    const row=node('div','','station')
    const input=node('input')
    input.type='number'
    input.value=p.daily
    input.setAttribute('aria-label',p.name+' 日配额')
    const apply=node('button','保存配额')
    apply.onclick=()=>refresh({action:'limit',revision:data.revision,id:p.id,limit:input.valueAsNumber})
    row.append(node('strong',p.name),input,apply,node('p','上限 '+p.max+' 次 · 设为 0 关闭 · 每日 UTC 零点重置'))
    get('limits').append(row)
  }
  items=data.candidates
  render()
  const sources=get('sources'),logs=get('logs')
  sources.replaceChildren()
  logs.replaceChildren()
  if(!data.sources.length)sources.append(node('p','没有启用的订阅。请在雷达设置中关联主题和来源。'))
  for(const {name,last,stale} of data.sources){
    const row=node('div','','station')
    row.append(node('strong',name),node('span',(stale?'断流 · ':'')+(last?.state||'等待检查'),stale||['失败','限流'].includes(last?.state)?'warn':'ok'))
    row.append(node('p','上次成功 '+time(last?.success)+'　下次检查 '+time(last?.next)))
    if(last)row.append(node('p',last.detail))
    sources.append(row)
  }
  for(const log of data.logs){
    const row=node('div','','station')
    row.append(node('strong',log.label),node('span',log.state+' · '+log.count+' 条新增'),node('p',time(log.at)+' · v'+log.revision+' · '+log.detail))
    logs.append(row)
  }
}
async function refresh(body){
  if(pending)return
  pending=true
  get('search').disabled=true
  get('open-search').disabled=true
  const status=get('status')
  if(body)status.textContent='处理中…'
  try{
    const res=await fetch(api,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
    const data=await res.json()
    if(!res.ok)throw Error(data.error||'操作失败')
    if(data.result||data.openResult){
      hits=new Set((data.result||data.openResult).hits)
      const report=get('query-report')
      report.replaceChildren()
      for(const q of data.result?.queries||[]){
        if(q.language==='*')continue
        report.append(node('p',[q.language,q.query,q.state,'返回 '+q.hits+' 条',q.relevant===undefined?'':'相关 '+q.relevant+' 条'].filter(Boolean).join(' · ')))
      }
      get('filter').value=''
      scope='quick'
      get('scope').querySelector('[data-scope="quick"]').hidden=false
      limit=15
    }
    draw(data)
    if(body){
      const c=data.result?.counts
      const scan=data.openResult
      const summary=c?['网页审查 '+c.reviewed+' 条','相关 '+c.relevant,'无关 '+c.unrelated,'证据不足 '+c.uncertain,'未审查 '+c.unavailable]:['已刷新']
      status.textContent=[...scan?['可筛 '+scan.available+' 条','本批新审 '+scan.scanned+' 条','累计命中 '+scan.hits.length+' 条','剩余 '+scan.remaining+' 条',...scan.issues]:summary,time(Date.now()),...(data.result?.issues||[])].join(' · ')
    }
  }catch(e){status.textContent=e.message}
  finally{pending=false;get('search').disabled=false;get('open-search').disabled=false}
}
get('search').onclick=()=>refresh({action:'search',term:get('term').value.trim(),contextId,intent:contextId?'':get('intent').value.trim(),
  languages:get('languages').value.split(/[,，、\s]+/).filter(Boolean)})
get('open-search').onclick=()=>refresh({action:'open',contextId})
get('term').onkeydown=e=>{if(e.key==='Enter')get('search').click()}
get('poll').onclick=()=>refresh({action:'poll'})
await refresh()
setInterval(()=>{if(!document.hidden&&!root.querySelector('details[open]'))refresh()},20000)
