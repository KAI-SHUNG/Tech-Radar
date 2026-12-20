// Inference cannot grant execution permissions. Only the scheduler supplies a task.
export interface ModelProvider{
  infer(input:{instruction:string,text:string,schema:object},signal:AbortSignal):Promise<unknown>
}
export interface AgentRunner{
  run(task:{version:string,id:string,authorizationRef:string,mode:'read-only',evidence:string[],budget:number,timeoutMs:number},
    signal:AbortSignal):Promise<unknown>
}
export function aiRoutes(selection:{model:string,runner:string},providers:ReadonlyMap<string,ModelProvider>,runners:ReadonlyMap<string,AgentRunner>){
  const model=providers.get(selection.model)
  const runner=runners.get(selection.runner)
  return {
    status:{model:selection.model,runner:selection.runner,modelRegistered:!!model,runnerRegistered:!!runner},
    model(){
      if(!model)throw Error('blocked: model provider unavailable')
      return model
    },
    runner(){
      if(!runner)throw Error('blocked: read-only runner unavailable')
      return runner
    }
  }
}
