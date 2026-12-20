import {topicDefaults} from '../domain/topics.ts'
export const openTopic={
  ...topicDefaults,name:'科技新品与重大更新',
  description:'不限技术方向。关注能解决具体问题、让新任务成为可能，或明显改善成本、效率、性能或可用性的产品首发和重大更新。说明谁可以用它完成什么，以及相比以往改变了什么。排除纯宣传、活动和常规维护。',
  search:{...topicDefaults.search,enabled:false}
}
export const seed={
  topics:[{...openTopic,id:'launches'}],
  sources:[{id:'vendor-news',name:'示例厂商公告',category:'公告',adapter:'feed',official:true,enabled:true,endpoint:'https://news.example.org/feed.xml',publisher:'示例厂商',pollMinutes:5,credentialRef:''}],
  bindings:[{sourceId:'vendor-news',topicId:'launches',enabled:true,weight:1}]
}
export const examples=['新型传感器可在全黑环境中测量距离','A compiler halves peak memory usage','视觉里程计开源工具发布','视觉里程计工程师招聘']
