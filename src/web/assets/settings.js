import {bindings,sourceFields,healthText} from './subscriptions.js'
const $=s=>document.querySelector(s)
const api=$('#settings').dataset.api
let state,draft,samples,kind='topics'
let links=[]
const names={topics:'关注主题',sources:'信息来源'}
function node(tag,text='',className=''){
  const el=document.createElement(tag)
  el.textContent=text
  el.className=className
  return el
}
function button(text,click,css=''){
  const b=node('button',text,css)
  b.onclick=click
  return b
}
function feedback(message,error=false){
  $('#notice').textContent=message
  $('#notice').className=error?'bad':''
}
async function request(body){
  const res=await fetch(api,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
  const data=await res.json()
  if(!res.ok)throw Error(data.error||'无法访问配置')
  return data
}
function field(parent,obj,key,title,type='text',wide=false){
  const label=node('label',title,wide?'wide':'')
  const input=node(type==='lines'?'textarea':Array.isArray(type)?'select':'input')
  if(Array.isArray(type)){
    for(const [value,name] of type)input.add(new Option(name,value))
  }else if(type!=='lines') input.type=type==='list'?'text':type
  if(type==='checkbox')input.checked=obj[key]
  else input.value=Array.isArray(obj[key])?obj[key].join('，'):obj[key]
  input.oninput=()=>{
    obj[key]=type==='checkbox'?input.checked:type==='number'?input.valueAsNumber:
      type==='list'?input.value.split(/[,，、\n]/).map(x=>x.trim()).filter(Boolean):input.value
    $('#result')?.replaceChildren()
    feedback('')
  }
  label.append(input)
  parent.append(label)
}
function topicFields(f){
  field(f,draft,'description','关注说明 · 描述产品能解决的问题或带来的改变','lines',true)
  f.append(node('p','只按说明筛选官方公告时，关闭主动搜索即可留空关键词。排除词仍生效。','wide muted'))
  field(f,draft,'includeAny','中英文关键词 · 逗号分隔','list',true)
  field(f,draft,'aliases','别名','list')
  field(f,draft,'excludeAny','排除词','list')
  field(f,draft,'languages','语言代码','list')
  field(f,draft,'weight','主题权重','number')
  field(f,draft.search,'everyMinutes','搜索周期（分钟）','number')
  field(f,draft.search,'enabled','主动搜索','checkbox')
  field(f,samples,'text','测试样本 · 每行一条','lines',true)
}
function showPreview(data){
  const out=$('#result')
  out.replaceChildren(node('h3',data.note))
  for(const line of data.impact)out.append(node('p',line))
  if(!data.impact.length)out.append(node('p','无有效订阅计划'))
  if(!data.after)return
  const {queries,reasons}=data.after
  out.append(node('p',queries.length?'计划查询':'无主动搜索计划','muted'))
  for(const q of queries)out.append(node('p',q.language+' · 每 '+q.everyMinutes+' 分钟 · '+q.terms.join(' / ')+(q.exclude.length?' · 排除 '+q.exclude.join(' / '):'')))
  samples.text.split('\n').forEach((text,i)=>out.append(node('div',text+'　'+(data.before?.reasons[i]||'未设置')+' → '+reasons[i],'reason')))
}
async function change(action,extra={}){
  if(action==='delete'){
    const byTopic=kind==='topics'
    const affected=state.current.bindings.filter(b=>(byTopic?b.topicId:b.sourceId)===draft.id)
      .map(b=>state.current[byTopic?'sources':'topics'].find(x=>x.id===(byTopic?b.sourceId:b.topicId)).name)
    if(!confirm('删除「'+draft.name+'」并解除订阅？关联项 · '+(affected.join('、')||'无')))return
  }
  const payload={action,revision:state.current.revision,item:draft,links,kind,samples:samples.text.split('\n'),...extra}
  const stamp=JSON.stringify([draft,links,samples])
  try{
    const data=await request(payload)
    if(action==='test'){
      if(stamp===JSON.stringify([draft,links,samples]))$('#health').textContent=healthText(data.result)
      return
    }
    if(action==='preview'){
      if(stamp===JSON.stringify([draft,links,samples]))showPreview(data)
      return
    }
    state=data
    render(state.current[kind][0])
    feedback('已生效 · v'+state.current.revision)
    if(action==='apply')showPreview(data.preview)
  }catch(e){feedback(e.message,true)}
}
function render(row,initialLinks){
  draft=structuredClone(row||state.defaults[kind])
  links=structuredClone(initialLinks??state.current.bindings.filter(b=>(kind==='topics'?b.topicId:b.sourceId)===draft.id))
  feedback('')
  $('#revision').textContent='当前版本 v'+state.current.revision
  const tabs=$('#tabs')
  tabs.replaceChildren()
  for(const [id,title] of Object.entries(names))tabs.append(button(title,()=>{kind=id;render(state.current[id][0])},id===kind?'active':''))
  const list=$('#items')
  list.replaceChildren(button('＋ 新建'+names[kind],()=>render(),'primary'))
  if(kind==='sources'&&state.catalog?.length){
    const library=node('details')
    library.append(node('summary','全球来源模板'))
    for(const source of state.catalog){
      library.append(button(source.name,()=>{
        const existing=state.current.sources.find(s=>s.adapter===source.adapter&&s.endpoint===source.endpoint)
        if(existing){render(existing);feedback('已添加该来源，可编辑订阅。');return}
        const selected=state.current.topics.filter(t=>t.enabled&&!t.includeAny.length&&!t.aliases.length)
          .map(t=>({...state.defaults.binding,topicId:t.id}))
        render(source,selected)
        feedback('来源草稿 · 请确认关联主题，保存后才会定时采集。')
      }))
    }
    list.append(library)
  }
  if(kind==='topics'&&state.defaults.openTopic)list.append(button('＋ 开放发现主题',()=>{
    const selected=state.current.sources.filter(s=>s.enabled&&s.official&&!s.credentialRef)
      .map(s=>({...state.defaults.binding,sourceId:s.id}))
    render(state.defaults.openTopic,selected)
    feedback('已预选公开官方来源。可编辑说明和订阅，保存后生效。请在发现页启用自动调研。')
  }))
  for(const entry of state.current[kind]){
    const b=button(entry.name,()=>render(entry),entry.id===draft.id?'selected':'')
    b.append(node('small',entry.enabled?'已启用':'已暂停'))
    list.append(b)
  }
  const form=$('#fields'),f=node('div','','grid'),actions=node('div','','buttons'),out=node('div')
  out.id='result'
  form.replaceChildren(node('h2',(draft.id?'编辑':'新建')+names[kind]),f,actions,out)
  field(f,draft,'name','名称')
  field(f,draft,'enabled','启用'+names[kind],'checkbox')
  if(kind==='topics')topicFields(f)
  else{
    sourceFields(f,state,draft,field,node)
    actions.append(button('测试连接',()=>change('test')))
  }
  bindings(f,state,kind,links,field,node)
  actions.append(button('预览变更',()=>change('preview')),button('保存并生效',()=>change('apply'),'primary'))
  if(draft.id)actions.append(button('复制',()=>render({...draft,id:undefined,name:draft.name+' 副本'})),button('删除',()=>change('delete'),'danger'))
  const history=node('details')
  history.append(node('summary','配置历史与回滚'))
  for(const h of state.history){
    const line=node('div','v'+h.revision+' · '+h.note,'reason')
    if(h.revision!==state.current.revision)line.append(button('恢复 v'+h.revision,()=>{
      if(confirm('将所有主题、来源及订阅恢复至 v'+h.revision+' 并生成新版本？'))change('rollback',{target:h.revision})
    }))
    history.append(line)
  }
  form.append(history)
}
try{
  state=await request()
  samples={text:state.examples.join('\n')}
  render(state.current[kind][0])
}catch(e){feedback(e.message,true)}
