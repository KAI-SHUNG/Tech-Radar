import {topicDefaults} from '../domain/topics.ts'
export const openTopic={
  ...topicDefaults,name:'科技新品与重大更新',
  description:'不限技术方向。寻找个人或小团队有机会验证的新软件、工具和技术能力。材料须能说明过去做不到的具体操作、被省去的关键步骤、显著降低的成本或刚开放的可复用能力。只有产品类别、普通上架、内容清单、宣传或预售而无技术变化的跳过。保留陌生团队和低热度项目。',
  search:{...topicDefaults.search,enabled:false}
}
export const seed={
  topics:[{...openTopic,id:'launches'}],
  sources:[{id:'vendor-news',name:'示例厂商公告',category:'公告',adapter:'feed',official:true,enabled:true,endpoint:'https://news.example.org/feed.xml',publisher:'示例厂商',pollMinutes:5,credentialRef:''}],
  bindings:[{sourceId:'vendor-news',topicId:'launches',enabled:true,weight:1}]
}
export const examples=['新型传感器可在全黑环境中测量距离','A compiler halves peak memory usage','视觉里程计开源工具发布','视觉里程计工程师招聘']
