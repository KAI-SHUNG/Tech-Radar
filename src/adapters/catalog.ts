import {sourceDefaults,type Source} from '../domain/sources.ts'

function template(name:string,publisher:string,adapter:string,endpoint:string,pollMinutes:number,category:string,official=false):Omit<Source,'id'>{
  return {...sourceDefaults,name,publisher,adapter,endpoint,pollMinutes,category,official}
}

// Drafts only. Saved subscriptions live in the versioned configuration.
export const catalog=(repositoryEndpoint:string)=>[
  template('Show HN · 最新提交','Hacker News','hn','https://news.ycombinator.com/shownew',5,'社区'),
  template('Show HN · 热门展示','Hacker News','hn','https://news.ycombinator.com/show',5,'社区'),
  template('Hacker News · 最新','Hacker News','hn','https://news.ycombinator.com/newest',5,'社区'),
  template('GitHub · 新仓库','GitHub','newRepos',repositoryEndpoint,15,'代码'),
  template('GitHub · Trending','GitHub','trending','https://github.com/trending',30,'代码'),
  template('GitHub Releases · Node.js','Node.js','repository','https://github.com/nodejs/node',15,'版本',true),
  template('GitHub Changelog','GitHub','feed','https://github.blog/changelog/feed/',15,'更新日志',true),
  template('Hugging Face · 新模型','Hugging Face','models','https://huggingface.co/api/models',15,'模型'),
  template('Product Hunt','Product Hunt','feed','https://www.producthunt.com/feed',30,'产品'),
  template('arXiv · cs.AI','arXiv','feed','https://rss.arxiv.org/rss/cs.AI',1440,'论文'),
  template('YouTube · OpenAI','OpenAI','channel','UCXZCJLdBC09xxGZ6gcdrc6A',30,'演示',true),
  template('Reddit · 编程','Reddit','feed','https://www.reddit.com/r/programming/.rss',30,'社区'),
  template('V2EX · 分享创造','V2EX','feed','https://www.v2ex.com/feed/create.xml',30,'社区'),
  template('Solidot','Solidot','feed','https://www.solidot.org/index.rss',30,'资讯'),
  template('IT之家','IT之家','feed','https://www.ithome.com/rss/',30,'资讯')
]
