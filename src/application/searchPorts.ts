import type {Entry,Journal} from './collection.ts'
import type {Assessments} from './judge.ts'
import type {Reviewer} from './review.ts'
import type {SearchContext} from '../domain/relevance.ts'

export type RequestPlan={query:string,language:string,page:number,sort:string,field?:string}
export interface SearchProvider{
  id:string
  name:string
  readonly perMinute?:number
  readonly authenticated?:boolean
  cacheMs?:number
  resetAt?():number
  ready():boolean
  requiresReview?:boolean
  plans(input:{term:string,languages:string[],exclude:string[],after:string,context?:SearchContext,intent?:string}):RequestPlan[]
  search(plan:RequestPlan):Promise<Entry[]>
  expand?(term:string,entries:Entry[]):RequestPlan|undefined
}
export type Backend={provider:SearchProvider,daily:number|null,review?:Reviewer,manualOnly?:boolean}
export interface SearchJournal extends Journal,Assessments{
  selected():string[]
  select(id:string,chosen:boolean,snapshot:unknown):void
  reserve(provider:string,day:string,max:number|null):boolean
  used(provider:string,day:string):number
  minuteReset(provider:string,now:number,limit:number):number
  recordRequest(provider:string,now:number):void
  availableAt(provider:string):number
  defer(provider:string,until:number):void
}
