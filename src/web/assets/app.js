import { terrain } from './terrain.js'

const $ = s=>document.querySelector(s)
const canvas=$('#terrain')
if(canvas)terrain(canvas)
const toastTimers=new WeakMap()
function toast(text){
  const output=$('#preview[open] #feedback') || $('#toast')
  output.textContent=text
  clearTimeout(toastTimers.get(output))
  toastTimers.set(output,setTimeout(()=>output.textContent='',2400))
}

document.addEventListener('click',async event=>{
  const button=event.target.closest('[data-copy]')
  if(!button)return
  try {
    await navigator.clipboard.writeText(button.dataset.copy)
    toast('链接已复制')
  }catch{prompt('请复制此链接',button.dataset.copy)}
})
function setupLibrary(){
  const search=$('#q'), topic=$('#topic')
  const cards=[...document.querySelectorAll('.card')]
  const options=[...document.querySelectorAll('[data-priority]')]
  const key='filters:'+$('.brand').pathname
  let priority=''
  try {
    const saved=JSON.parse(sessionStorage.getItem(key) || '{}')
    search.value=saved.q||''
    if([...topic.options].some(o=>o.value===saved.topic))topic.value=saved.topic
    priority=saved.priority||''
  } catch {}
  let pending
  async function filter(){
    const q=search.value.trim().toLowerCase()
    pending?.abort()
    const request=pending=new AbortController()
    const status=$('#search-status')
    status.hidden=true
    const matches=new Map()
    if(q){
      try{
        const url=new URL(search.dataset.url,location.origin)
        url.searchParams.set('q',q)
        const result=await fetch(url,{signal:request.signal})
        if(!result.ok)throw Error()
        for(const hit of await result.json())matches.set(hit.id,hit)
      }catch{
        if(request.signal.aborted)return
        status.textContent='搜索失败，保留上次结果。请重试。'
        status.hidden=false
        return
      }
    }
    if(request.signal.aborted)return
    for(const btn of options)btn.setAttribute('aria-pressed',String(btn.dataset.priority===priority))
    for(const card of cards){
      const {rank,id,version,topic:name}=card.dataset
      const hit=matches.get(id)
      card.hidden=Boolean((priority&&rank!==priority)||(topic.value&&topic.value!==name)||(q&&hit?.revision!==version))
      const detail=card.querySelector('.match')
      detail.hidden=!hit
      detail.textContent=hit?hit.field+' · '+hit.excerpt:''
    }
    const count=cards.filter(c=>!c.hidden).length
    $('.list-head small').textContent=count
    $('#empty').hidden=count>0
    $('#topic-name').textContent=topic.value||'全部主题'
    try{sessionStorage.setItem(key,JSON.stringify({priority,q,topic:topic.value}))}catch{}
  }
  for (const btn of options)btn.onclick=()=>{priority=btn.dataset.priority;filter()}
  search.oninput=filter
  topic.onchange=filter
  $('#clear').onclick=()=>{priority='';search.value='';topic.value='';filter()}
  document.addEventListener('keydown',event=>{
    if(event.key==='/' && event.target!==search && search.offsetWidth){event.preventDefault();search.focus()}
  })
  filter()
}
if($('#library'))setupLibrary()

const dialog=$('#preview')
if(dialog){
  $('.show-preview').onclick=()=>dialog.showModal()
  if(new URLSearchParams(location.search).get('preview')==='1')dialog.showModal()
  dialog.onclick=event=>{if(event.target===dialog)dialog.close()}
  $('#close').onclick=()=>dialog.close()
}
const versions=$('.versions')
if(versions){
  document.addEventListener('click',event=>{
    if(!versions.contains(event.target))versions.open=false
  })
  document.addEventListener('keydown',e=>{if(e.key==='Escape')versions.open=false})
}
