import {requireValid} from './validation.ts'

export const rubricVersion='radar-judge-v2'
export const axes=[
  {name:'重要性',criteria:[
    ['workflow','工作方式改变',35,'无变化','减少关键步骤','完成过去不可行的工作'],
    ['reach','影响面',25,'无实际使用场景','一个群体的常见场景','多个群体的高频场景'],
    ['verification','独立验证',20,'独立复测失败','一次可复现的独立实测','多方独立重复验证'],
    ['growth','热度增速',20,'同口径下降','同口径稳定增长','多期持续显著加速']
  ]},
  {name:'复刻价值',criteria:[
    ['gap','开源缺口',30,'已有等价实现','有可复现的局部缺口','核心缺口已反复证实'],
    ['demand','真实需求',25,'明确无需求','有具体用户反馈','多群体持续反馈相同痛点'],
    ['week','一周可行性',20,'关键依赖不可获得','已有主要组件可组合','公开基线可直接复现核心体验'],
    ['test','可测试性',15,'无可观察结果','能定义可重复验收步骤','有公开用例与明确基准'],
    ['maintenance','维护可承受性',10,'依赖封闭且频繁破坏','部分外部依赖可替代','接口稳定且维护成本已有验证']
  ]}
] as const

export type EvidenceRef={key:string,title:string,url:string}
export type Finding={score:number|null,reason:string,refs:number[]}
export type Axis={name:string,low:number,high:number,coverage:number,items:(Finding & {label:string,weight:number})[]}
export type Judgment={id:string,version:string,revision:number,model:string,at:number,summary:string,decision:string,
  axes:Axis[],sources:EvidenceRef[],members:string[]}

export function calculate(input:unknown,allowed:Set<number>):Axis[]{
  requireValid(input!==null&&typeof input==='object'&&!Array.isArray(input),'评审缺少分项')
  const rows=input as Record<string,Finding>
  requireValid(Object.keys(rows).length===axes.reduce((n,a)=>n+a.criteria.length,0),'维度数量不匹配')
  return axes.map(axis=>{
    let coverage=0,points=0
    const items=axis.criteria.map(([key,label,weight])=>{
      const row=rows[key]
      requireValid(row&&typeof row.reason==='string'&&row.reason.trim()&&row.reason.length<=200,'缺少判定依据 · '+label)
      const {score,refs,reason}=row
      requireValid(Array.isArray(refs)&&refs.every(n=>allowed.has(n))&&new Set(refs).size===refs.length,'证据引用无效 · '+label)
      if(score!==null){
        requireValid(Number.isInteger(score)&&score>=0&&score<=5&&refs.length,'分数或引用无效 · '+label)
        requireValid(key!=='growth'||refs.length>=2,'增速缺少多期证据')
        coverage+=weight
        points+=weight*score
      }
      return {score,refs,reason,label,weight}
    })
    return {name:axis.name,coverage,low:points/5,high:points/5+100-coverage,items}
  })
}
