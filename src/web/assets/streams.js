export function drawStreams(streams,data,node,time,scanSource){
  streams.replaceChildren()
  if(!data.feed.length)streams.append(node('p','暂无公开条目，请关联来源并立即检查。'))
  for(const source of data.feed){
    const group=node('details')
    group.append(node('summary',[source.name,source.entries.length+' 条',source.state].join(' · ')))
    group.ontoggle=()=>{
      if(!group.open||group.children.length>1)return
      if(data.canOpen){
        const scan=node('button','筛选本来源 · 最多 1 次模型调用')
        scan.onclick=()=>scanSource(source.id)
        group.append(scan)
      }
      for(const e of source.entries){
        const row=node('div','','station')
        for(const [href,name] of [[e.url,e.title],[e.discussion,'原帖讨论 ↗']]){
          if(!href)continue
          const a=node('a',name)
          a.href=href
          a.target='_blank'
          a.rel='noopener noreferrer'
          row.append(a)
        }
        row.append(node('p',['#'+e.rank,e.author,'发布 '+(e.published||'未知'),'首次观测 '+time(e.seen),
          'v'+e.revision,e.baseline?'首次基线':''].filter(Boolean).join(' · ')))
        group.append(row)
      }
    }
    streams.append(group)
  }
}
