import {statSync,readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'

export function environment(file='.data/.env'){
  let env:Record<string,string|undefined>={},modified=-1
  function value(name:string){
    const time=statSync(file,{throwIfNoEntry:false})?.mtimeMs??0
    if(time!==modified){
      env=time?parseEnv(readFileSync(file,'utf8')):{}
      modified=time
    }
    return process.env[name]||env[name]||''
  }
  function quota(name:string,fallback:number){
    const raw=value(name)
    if(!raw)return fallback
    const n=Number(raw)
    return Number.isSafeInteger(n)&&n>=0?n:0
  }
  return {value,quota}
}
