import {sourceDefaults,source} from '../domain/sources.ts'

// Templates are copied to versioned settings once. Only saved subscriptions drive polling.
export const companies=[
  ['OpenAI','https://openai.com/news/rss.xml'],
  ['Google','https://blog.google/innovation-and-ai/technology/ai/rss/'],
  ['Microsoft','https://blogs.microsoft.com/feed/'],
  ['Apple','https://developer.apple.com/news/rss/']
].map(([publisher,endpoint])=>source('news-'+publisher.toLowerCase(),{
  ...sourceDefaults,id:'news-'+publisher.toLowerCase(),publisher,name:publisher+' 官方动态',official:true,adapter:'feed',endpoint,pollMinutes:30
},[]))
