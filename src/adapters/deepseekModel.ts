import type {ModelProvider} from '../application/ai.ts'

export function deepseekModel(key:()=>string,model:string,call=fetch):ModelProvider{
  return {
    async infer({instruction,text,schema},signal){
      const token=key()
      if(!token)throw Error('缺少推理凭据')
      const response=await call('https://api.deepseek.com/chat/completions',{
        method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
        redirect:'error',signal,
        body:JSON.stringify({model,thinking:{type:'disabled'},temperature:0,max_tokens:7000,
          response_format:{type:'json_object'},messages:[
            {role:'system',content:instruction+' '+JSON.stringify(schema)},
            {role:'user',content:text}
          ]})
      })
      if(!response.ok)throw Error('推理请求失败')
      const data=await response.json()
      const answer=data.choices?.[0]
      if(answer?.finish_reason!=='stop')throw Error('推理输出不完整')
      return JSON.parse(answer.message.content)
    }
  }
}
