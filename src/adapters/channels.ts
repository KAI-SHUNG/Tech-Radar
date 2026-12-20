import type {Channel} from '../application/delivery.ts'

export const local:Channel={id:'local',name:'本地模拟接收端',external:false,ready:()=>true,send:async()=> 'sent'}
export function webhook(value:(key:string)=>string,publicSite:boolean,call=fetch):Channel{
  const endpoint=()=>value('RADAR_WEBHOOK_URL')
  const ready=()=>publicSite&&value('RADAR_ALLOW_WEBHOOK')==='1'&&URL.canParse(endpoint())&&new URL(endpoint()).protocol==='https:'
  return {id:'webhook',name:'HTTPS Webhook',external:true,ready,async send(message){
    if(!ready())return 'failed'
    const res=await call(endpoint(),{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
      headers:{'Content-Type':'application/json'},body:JSON.stringify(message)})
    return res.ok?'sent':res.status===429||res.status>=500?'retry':'failed'
  }}
}
