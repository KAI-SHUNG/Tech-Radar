export function automation(root,{auto,revision,topics},node,refresh,time){
  const {settings,templates,channels,events,scans,priorities}=auto
  root.hidden=false
  const title=node('div','','heading')
  const button=(name,fn)=>{
    const b=node('button',name)
    b.onclick=fn
    return b
  }
  function field(parent,label,value){
    const el=node('label',label+' ')
    const input=node('input')
    input.type=typeof value==='boolean'?'checkbox':'number'
    if(input.type==='checkbox')input.checked=value
    else input.value=value
    el.append(input)
    parent.append(el)
    return input
  }
  function action(action,settings,id){refresh({action,revision,settings,id})}
  title.append(node('h2','官方动态 · '+(settings.enabled?'自动调研中':'自动调研已关闭')))
  const panel=node('details')
  panel.append(node('summary','监控与通知设置'))
  panel.append(node('p','从已订阅的公开官方来源识别新品，每批优先调研 1 项。筛选、补查和报告可能产生 API 费用。首次基线仅预览。'))
  const line=node('div','','station')
  const enabled=field(line,'自动调研',settings.enabled)
  const days=field(line,'回看天数',settings.days)
  const hours=field(line,'补查间隔（小时）',settings.hours)
  line.append(button('保存监控',()=>action('monitoring',{enabled:enabled.checked,days:days.valueAsNumber,hours:hours.valueAsNumber})))
  panel.append(line,button('添加官方订阅 · '+templates.join(' / '),()=>action('install')))
  for(const c of channels){
    const row=node('div','','station'),s=c.subscription
    row.append(node('strong',c.name))
    if(!c.ready)row.append(node('span','未启用 · 需服务端授权、公开站点和接收地址'))
    else{
      const on=field(row,'启用',!!s),first=field(row,'首发',s?.first??true),updates=field(row,'更新',s?.updates??true)
      const selection=(values,selected)=>{
        const checks=values.map(v=>field(row,v,selected.includes(v)))
        return ()=>values.filter((_,i)=>checks[i].checked)
      }
      const levels=selection(priorities,s?.priorities||priorities)
      row.append(node('small','主题留空表示全部'))
      const chosen=selection(topics.map(t=>t.name),s?.topics||[])
      row.append(button('保存通道',()=>{
        if(on.checked&&c.external&&!confirm('确认允许此通道向外发送后续匹配通知？'))return
        action('channel',{enabled:on.checked,first:first.checked,updates:updates.checked,priorities:levels(),topics:chosen()},c.id)
      }))
      if(s)row.append(button('测试通道',()=>{
        if(!c.external||confirm('向外部通道发一条测试消息？'))action('testChannel',undefined,c.id)
      }))
    }
    panel.append(row)
  }
  const labels={retry:'等待重试',failed:'失败',unknown:'送达未知',sent:'已接收',blocked:'已阻止',queued:'排队中',running:'处理中'}
  panel.append(node('h3','最近投递'))
  if(!events.length)panel.append(node('p','暂无投递。每份已发布报告都可单独预览。'))
  for(const e of events)panel.append(node('p',[time(e.at),e.channel,e.notice.title,labels[e.status],e.detail,'尝试 '+e.attempt+' 次'].filter(Boolean).join(' · ')))
  root.replaceChildren(title)
  for(const scan of scans.slice(0,2)){
    const summary=Object.entries(scan.counts).map(([name,n])=>name+' '+n+' 条').join(' · ')
    root.append(node('p',[time(scan.at),summary,scan.detail||'筛选中',scan.names?.length>1?'全部命中 · '+scan.names.join('、'):''].filter(Boolean).join(' · ')))
  }
  root.append(panel)
}
