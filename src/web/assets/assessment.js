export function assessment(node,j){
  const group=node('div','','assessment')
  const overview=node('div','','scores')
  const details=node('details')
  details.append(node('summary','评分依据与合并判定 · '+j.members.length+' 个候选'))
  details.append(node('p',j.decision))
  for(const axis of j.axes){
    const range=axis.coverage===0?'未知':axis.low===axis.high?axis.low:axis.low+'–'+axis.high
    overview.append(node('span',axis.name+' '+range+'　证据覆盖 '+axis.coverage+'%'))
    details.append(node('h4',axis.name))
    for(const item of axis.items){
      const refs=item.refs.map(n=>'['+n+']').join(' ')
      const row=node('div','','criterion')
      row.append(node('b',item.label+' · '+item.weight+'%'),node('strong',item.score===null?'未知':item.score+' / 5'),node('p',item.reason+' '+refs))
      details.append(row)
    }
  }
  details.append(node('h4','送审材料'))
  j.sources.forEach((s,i)=>{
    const link=node('a','['+(i+1)+'] '+s.title)
    link.href=s.url
    link.target='_blank'
    link.rel='noopener noreferrer'
    details.append(link)
  })
  details.append(node('p',[j.model,j.version,'配置 v'+j.revision,new Date(j.at).toLocaleString('zh-CN')].join(' · ')))
  group.append(overview,details)
  return group
}
