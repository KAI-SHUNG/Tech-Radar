import {topicDefaults} from '../domain/topics.ts'
export const seed={
  topics:[{...topicDefaults,id:'desktop',name:'桌面智能助手',includeAny:['桌面智能体','语音控制电脑','computer use','desktop agent'],excludeAny:['招聘','job opening'],weight:1.2},
    {...topicDefaults,id:'voice',name:'实时语音',includeAny:['双工语音','full duplex voice']}],
  sources:[{id:'vendor-news',name:'示例厂商公告',category:'公告',adapter:'feed',official:true,enabled:true,endpoint:'https://news.example.org/feed.xml',publisher:'示例厂商',pollMinutes:5,credentialRef:''}],
  bindings:[{sourceId:'vendor-news',topicId:'desktop',enabled:true,weight:1},{sourceId:'vendor-news',topicId:'voice',enabled:true,weight:0.8}]
}
export const examples=['桌面智能体支持语音控制电脑','Full duplex voice on desktop','视觉里程计开源工具发布','视觉里程计工程师招聘']
