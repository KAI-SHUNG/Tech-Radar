// Existing installations retain their own themes and bindings across upgrades.
import {topicDefaults} from '../src/domain/topics.ts'
import {seed as current} from '../src/adapters/configSeed.ts'
export {examples} from '../src/adapters/configSeed.ts'
export const seed={
  topics:[{...topicDefaults,id:'desktop',name:'桌面智能助手',includeAny:['桌面智能体','语音控制电脑','computer use','desktop agent'],excludeAny:['招聘','job opening'],weight:1.2},
    {...topicDefaults,id:'voice',name:'实时语音',includeAny:['双工语音','full duplex voice']}],
  sources:current.sources,
  bindings:[{sourceId:'vendor-news',topicId:'desktop',enabled:true,weight:1},{sourceId:'vendor-news',topicId:'voice',enabled:true,weight:0.8}]
}
