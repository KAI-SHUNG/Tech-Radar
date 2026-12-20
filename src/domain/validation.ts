export function requireValid(ok:unknown,error:string):asserts ok {
  if(!ok)throw new Error(error)
}
export function label(value:string,field:string,optional=false){
  requireValid(typeof value==='string' && (optional||value.trim()) && value.length<=500,field+'格式无效')
  return value.trim()
}
export function positive(value:number,integer=false){
  requireValid(Number.isFinite(value)&&value>0&&(!integer||Number.isSafeInteger(value)),integer?'周期必须为正整数':'权重必须为正数')
  return value
}
export function flag(value:boolean){
  requireValid(typeof value==='boolean','开关无效')
  return value
}
