export type Task={id:string,kind:string,version:number,status:string,attempt:number,at:number,next:number,payload:unknown,detail:string}
export interface WorkStore{
  get(id:string):Task|undefined
  all(kind:string):Task[]
  save(task:Task,version?:number):boolean
}
export type Digest=(value:unknown)=>string
export function queue(db:WorkStore,clock:()=>number){
  function update(task:Task,patch:Partial<Task>){
    const row={...task,...patch,at:clock(),version:task.version+1}
    if(db.save(row,task.version))return row
  }
  function create(kind:string,id:string,payload:unknown){
    return db.save({id,kind,payload,status:'queued',version:1,at:clock(),next:0,attempt:0,detail:''})
  }
  function claim(task:Task,ms=180000){
    if(!['queued','retry','running'].includes(task.status)||task.next>clock())return
    const lease=update(task,{status:'running',next:clock()+ms,attempt:task.attempt+1})
    if(!lease)return
    function check(){
      if(db.get(task.id)?.version!==lease!.version||lease!.next<=clock())throw Error('任务已撤销或过期')
    }
    return {check,attempt:lease.attempt,finish(status:string,detail='',payload=task.payload,delay=0){
      check()
      return update(lease,{status,detail,payload,next:clock()+delay})
    }}
  }
  return {create,claim,update}
}
