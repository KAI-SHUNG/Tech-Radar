import {get} from 'node:https'
import {lookup} from 'node:dns/promises'
import ipaddr from 'ipaddr.js'
import {UpstreamError,type Cursor} from '../application/collection.ts'

export function publicAddress(ip:string){
  return ipaddr.process(ip).range()==='unicast'
}
export async function publicHttp(address:string,cursor:Cursor,credentials?:{host:string,token:string},hops=0):Promise<{address:string,body:string,cursor:Cursor,unchanged?:boolean}>{
  const url=new URL(address)
  if(hops>3||url.protocol!=='https:'||url.port||url.username||url.password||url.hostname.startsWith('[')||url.hostname.endsWith('.example.org'))
    throw new UpstreamError('请使用真实的公开 HTTPS 来源')
  const records=await lookup(url.hostname,{all:true,family:4})
  const trustedProxyHost=(process.env.RADAR_FAKE_DNS_HOSTS||'').split(',').includes(url.hostname)
  if(!records.length||records.some(r=>!publicAddress(r.address)&&
    !(trustedProxyHost&&!credentials&&/^198\.(18|19)\./.test(r.address))))
    throw new UpstreamError('域名解析到非公网地址，请检查 DNS 或代理设置')
  const headers:Record<string,string>={'user-agent':'Tech-Radar/1.0','accept-encoding':'identity'}
  if(cursor.etag)headers['if-none-match']=cursor.etag
  if(cursor.modified)headers['if-modified-since']=cursor.modified
  if(credentials){
    if(credentials.host!==url.hostname||!credentials.token)throw new UpstreamError('认证引用未授权此域名')
    headers.authorization='Bearer '+credentials.token
  }
  return new Promise((resolve,reject)=>{
    const request=get(url,{agent:false,headers,family:4,signal:AbortSignal.timeout(12000),
      lookup:(_name,_opts,done)=>done(null,records[0].address,4)},res=>{
      const code=res.statusCode||0,h=res.headers
      res.on('error',reject)
      if(code===304){res.resume();resolve({address,body:'',cursor,unchanged:true});return}
      if(code>=300&&code<400&&h.location){
        res.resume()
        try{resolve(publicHttp(new URL(h.location,url).href,cursor,credentials,hops+1))}catch(e){reject(e)}
        return
      }
      if(code!==200){
        res.resume()
        reject(new UpstreamError('HTTP '+code,code===429?Math.max(60000,Number(h['retry-after']||0)*1000||0):0))
        return
      }
      const chunks:Buffer[]=[]
      let size=0
      res.on('data',(part:Buffer)=>{
        size+=part.length
        if(size>6*1024*1024){reject(new UpstreamError('内容超过 6 MB'));res.destroy()}
        else chunks.push(part)
      })
      res.on('end',()=>resolve({address,body:Buffer.concat(chunks).toString(),cursor:{etag:h.etag,modified:h['last-modified']}}))
    })
    request.on('error',reject)
  })
}
