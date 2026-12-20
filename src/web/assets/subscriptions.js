export function bindings(f,state,kind,links,field,node){
  const byTopic=kind==='topics'
  const key=byTopic?'sourceId':'topicId'
  const choices=state.current[byTopic?'sources':'topics']
  f.append(node('h3',byTopic?'订阅来源':'关联主题','wide'))
  if(!choices.length)f.append(node('p','暂无可关联项','muted wide'))
  for(const choice of choices){
    const line=node('div','','binding wide')
    const linked=links.find(b=>b[key]===choice.id)
    const link=linked||{...state.defaults.binding,[key]:choice.id}
    const box=node('input')
    box.type='checkbox'
    box.checked=!!linked
    const label=node('label',choice.name+(choice.enabled?'':' · 已暂停'))
    label.prepend(box)
    const options=node('div','','binding')
    options.hidden=!linked
    field(options,link,'enabled','启用订阅','checkbox')
    field(options,link,'weight','订阅权重','number')
    box.onchange=()=>{
      if(box.checked)links.push(link)
      else links.splice(links.indexOf(link),1)
      options.hidden=!box.checked
      document.querySelector('#result').replaceChildren()
    }
    line.append(label,options)
    f.append(line)
  }
}
export function healthText(h){
  if(!h)return '尚未测试 · 测试连接会访问此公开来源'
  return [h.mode,h.ok?'连接成功':h.error,h.address,h.ok?h.entry:'', '上次成功 '+(h.lastSuccess?new Date(h.lastSuccess).toLocaleString():'无')].filter(Boolean).join(' · ')
}
export function sourceFields(f,state,draft,field,node){
  field(f,draft,'publisher','发布方')
  field(f,draft,'category','类别')
  field(f,draft,'adapter','接入类型',Object.entries(state.adapters))
  field(f,draft,'official','官方来源','checkbox')
  field(f,draft,'endpoint','公开 HTTPS 地址或频道 ID','text',true)
  field(f,draft,'pollMinutes','轮询周期（分钟）','number')
  field(f,draft,'credentialRef','认证引用',[['','无需认证'],...state.refs.map(r=>[r,r])])
  const status=node('p',healthText(state.health[draft.id]),'wide muted')
  status.id='health'
  f.append(status)
  f.addEventListener('input',()=>{status.textContent='草稿已修改 · 请重新测试'})
}
