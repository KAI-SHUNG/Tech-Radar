import {chromium} from 'playwright'
import {mkdirSync,existsSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import { samples } from '../src/adapters/samples.ts'
import { sqliteStore } from '../src/adapters/sqlite.ts'
import { publish } from '../src/application/publish.ts'
import { mountProbe } from '../src/web/probe.ts'
import { reader } from '../src/application/read.ts'
import { routes } from '../src/web/routes.ts'
import { server } from '../src/web/server.ts'
import {configuration} from '../src/application/config.ts'
import {configStore} from '../src/adapters/configStore.ts'
import {seed,examples} from './legacy-config.ts'
import {openTopic} from '../src/adapters/configSeed.ts'
import {catalog} from '../src/adapters/catalog.ts'
import {simulated} from '../src/adapters/simulated.ts'
import {collection} from '../src/application/collection.ts'
import {discovery} from '../src/application/discovery.ts'
import {workStore,digest} from '../src/adapters/work.ts'
import {openDiscovery} from '../src/application/openDiscovery.ts'
import {queryPlanner} from '../src/application/queryPlanner.ts'
import {sqliteJournal} from '../src/adapters/journal.ts'
import {deepseek,repositoryEndpoint} from '../src/adapters/search.ts'
import {axes} from '../src/domain/rubric.ts'

mkdirSync('.test-output',{recursive:true})
const executablePath = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync)
const browser=await chromium.launch({executablePath, headless:true})
try {
  for (const prefix of ['/','/radar/']){
    const port=prefix==='/'?17431:17432
    const paths=routes('http://127.0.0.1:'+port+prefix)
    const data=samples()
    const store=sqliteStore(':memory:')
    const probe=mountProbe(paths)
    const db=configStore(':memory:',seed)
    const journal=sqliteJournal(':memory:')
    const work=workStore(':memory:')
    const collector=collection(db,async s=>({address:s.endpoint,entries:s.adapter==='hn'?
      [{title:'Show HN: New Lens',text:'new optical sensor',url:'https://example.org/lens',discussion:'https://example.org/thread',author:'test'}]:[]}),journal)
    const open=openDiscovery(db,collector,{async infer({text}){
      const {articles}=JSON.parse(text)
      return {matches:[{n:1,name:'New Lens',reason:'新型光学传感器',topicId:articles[0].topics[0].id}]}
    }},'fixture',work,digest)
    const monitor=discovery(db,journal,collector,[
      {provider:deepseek(()=>'test',async()=>Response.json({results:[{title:'Test Radar',url:'https://example.org/1'}]})),daily:null,
        planner:queryPlanner({async infer(){return {queries:[{language:'zh',query:'测试雷达',exclude:[]},{language:'en',query:'radar demo',exclude:[]}]}}},'fixture',work,digest),
        review:async(_,__,rows)=>rows.map(e=>({...e,review:{verdict:'relevant',reason:'测试产品符合主题'}}))}
    ],Date.now,{quotaId:'deepseek',name:'fixture',model:{async infer(){
      const ratings=Object.fromEntries(axes.flatMap(a=>a.criteria.map(([key])=>[key,{score:null,refs:[],reason:'材料不足'}])))
      return {ratings,summary:'评审摘要',same:[1],decision:'独立事件'}
    }}},undefined,undefined,undefined,open)
    const host=server(reader(store,store.notice),paths,probe,configuration(db,examples,simulated,[],openTopic,catalog(repositoryEndpoint)),monitor)
    host.listen(port,'127.0.0.1')
    await once(host,'listening')
    try{
      for(const pair of [...data].reverse())await publish(store,probe.check,pair)
      const context=await browser.newContext({viewport:{width:1440,height:960},permissions:['clipboard-read','clipboard-write']})
      const p=await context.newPage()
      const errors:string[]=[]
      p.on('pageerror',e=>errors.push(e.message))
      p.setDefaultTimeout(4000)
      await p.goto(paths.origin+paths.library)
      await p.screenshot({path:'.test-output/desktop.png'})
      await p.locator('.versions summary').click()
      await p.locator('.version-list a').last().click()
      await p.reload()
      await p.locator('.show-preview').click()
      assert.equal(await p.locator('.notification').getAttribute('href'),paths.link(data.at(-1)!))
      await p.screenshot({path:'.test-output/notification.png'})
      await p.locator('.notification').click()
      await p.locator('.update a').click()
      assert.equal(p.url(),paths.link(data[0]))
      for(const term of ['freefall','DeskDive','ActionCoordinator']){
        await p.locator('#q').fill(term)
        await p.locator('.card:visible .match').filter({hasText:term}).waitFor()
        assert.equal(await p.locator('.card:visible').count(),1)
      }
      await p.locator('#q').fill('')
      await p.getByRole('button',{name:'P1',exact:true}).click()
      assert.equal(await p.locator('.card:visible').count(),2)
      await p.locator('#q').fill('Amphion')
      await p.locator('.card:visible .match').filter({hasText:'Amphion'}).waitFor()
      assert.equal(await p.locator('.card:visible').count(),1)
      await p.locator('#q').fill('missing')
      await p.locator('#clear').click()
      await p.locator('#topic').selectOption({label:'实时语音'})
      assert.equal(await p.locator('.card:visible').count(),1)
      await p.locator('#topic').selectOption('')
      await p.locator('.card').first().click()
      await p.getByText('读 AI 实施方案').click()
      await p.reload()
      assert.equal(p.url(),paths.link(data[0],'ai'))
      await p.getByLabel('复制链接').click()
      await p.locator('#toast').waitFor()
      assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),p.url())
      const dl=p.waitForEvent('download')
      await p.getByLabel('导出 Markdown').click()
      assert((await dl).suggestedFilename().endsWith('ai.md'))
      await p.setViewportSize({width:390,height:844})
      await p.getByText('决策报告',{exact:true}).click()
      await p.screenshot({path:'.test-output/mobile.png'})
      assert(await p.locator('.scroll-table').first().evaluate(e=>e.scrollWidth>e.clientWidth))
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await p.locator('.back').click()
      assert.equal(await p.locator('.card:visible').count(),4)
      await p.getByText('雷达设置').click()
      const click=(name:string)=>p.getByRole('button',{name,exact:true}).click()
      await click('＋ 新建关注主题')
      await p.getByLabel('名称').fill('嵌入式视觉')
      await p.getByLabel('中英文关键词').fill('视觉里程计')
      await p.getByLabel('排除词').fill('招聘')
      await click('预览变更')
      await p.getByText(/排除 · 招聘/).last().waitFor()
      await click('保存并生效')
      await p.getByText('已生效 · v2').waitFor()
      await p.reload()
      await p.getByLabel('启用关注主题').uncheck()
      await click('预览变更')
      await p.getByText('无主动搜索计划').waitFor()
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await click('信息来源')
      await click('测试连接')
      await p.getByText(/连接成功/).waitFor()
      await p.getByLabel('桌面智能助手').uncheck()
      await p.getByLabel('公开 HTTPS').fill('https://news.example.org/changed')
      await click('预览变更')
      await p.getByText(/分钟一次 → 实时语音/).waitFor()
      await click('保存并生效')
      await p.getByText('已生效 · v3').waitFor()
      await p.reload()
      await click('信息来源')
      assert.equal(await p.getByLabel('公开 HTTPS').inputValue(),'https://news.example.org/changed')
      assert(!await p.getByLabel('桌面智能助手').isChecked())
      assert(await p.getByLabel('实时语音').isChecked())
      await p.getByText('配置历史与回滚').click()
      p.once('dialog',d=>d.accept())
      await click('恢复 v2')
      await p.getByText('已生效 · v4').waitFor()
      assert(await p.getByLabel('桌面智能助手').isChecked())
      await p.setViewportSize({width:1360,height:900})
      await p.evaluate(()=>window.scrollTo(0,0))
      await p.screenshot({path:'.test-output/settings.png'})
      await click('关注主题')
      await click('复制')
      await click('保存并生效')
      await p.getByText('已生效 · v5').waitFor()
      p.once('dialog',d=>d.accept())
      await click('删除')
      await p.getByText('已生效 · v6').waitFor()
      await click('信息来源')
      await click('＋ 新建信息来源')
      await p.getByLabel('名称').fill('项目公告')
      await p.getByLabel('发布方').fill('样例团队')
      await p.getByLabel('公开 HTTPS').fill('http://localhost')
      await click('保存并生效')
      await p.getByText(/请输入 HTTPS/).waitFor()
      await p.getByLabel('公开 HTTPS').fill('https://example.org/news')
      await p.getByLabel('实时语音').check()
      await click('保存并生效')
      await p.getByText('已生效 · v7').waitFor()
      await click('关注主题')
      await click('＋ 开放发现主题')
      assert.equal(await p.getByLabel('中英文关键词').inputValue(),'')
      assert(!await p.getByLabel('主动搜索').isChecked())
      await p.getByLabel('关注说明').fill('关注明显减少资源消耗的新品，不限行业')
      await click('预览变更')
      await p.getByText(/待官方公告语义筛选/).first().waitFor()
      await click('保存并生效')
      await p.getByText('已生效 · v8').waitFor()
      assert.equal(db.get().topics[0].description,'关注明显减少资源消耗的新品，不限行业')
      assert(db.get().bindings.some(b=>b.topicId===db.get().topics[0].id&&b.sourceId==='vendor-news'))
      await click('信息来源')
      await p.getByText('全球来源模板').click()
      await click('Show HN · 最新提交')
      assert.equal(await p.getByLabel('公开 HTTPS').inputValue(),'https://news.ycombinator.com/shownew')
      await click('保存并生效')
      await p.getByText('已生效 · v9').waitFor()
      const old=await context.request.get(paths.link(data.at(-1)!))
      assert.equal(old.status(),200)
      const forbidden=await context.request.post(paths.origin+paths.config,{data:{}})
      assert.equal(forbidden.status(),403)
      await p.getByText('发现',{exact:true}).click()
      await p.getByText('搜索服务与配额',{exact:true}).click()
      await p.locator('#providers').getByText(/本地不限次/).waitFor()
      assert.equal(await p.locator('#limits input').count(),0)
      await p.getByText('搜索服务与配额',{exact:true}).click()
      await click('立即检查')
      await p.getByText('建立基线',{exact:true}).first().waitFor()
      await p.locator('#feed > summary').click()
      await p.locator('#streams summary').filter({hasText:'Show HN'}).click()
      assert.equal(await p.getByText('原帖讨论 ↗').getAttribute('href'),'https://example.org/thread')
      await p.locator('#feed > summary').click()
      await click('无关键词发现')
      await p.getByText(/累计命中 1 条/).waitFor()
      await p.locator('.candidate').filter({hasText:'New Lens'}).waitFor()
      await p.getByLabel('主动搜索').fill('Test Radar')
      assert.equal(await p.locator('#monitor select').count(),0)
      await p.getByLabel('检索意图').fill('自由定义方向')
      await click('联网搜索')
      await p.getByText(/网页审查 2 条/).waitFor()
      await p.locator('#query-report').getByText(/radar demo lang:en/).waitFor()
      await click('相关性通过')
      await p.getByLabel('本地筛选').fill('test radar')
      await p.getByText(/证据与排名/).first().click()
      await p.getByText('模型审查 · 测试产品符合主题').first().waitFor()
      await click('AI 评审 · 1 次')
      await p.getByText(/评分依据与合并判定/).click()
      assert.equal(await p.locator('.criterion').count(),9)
      await click('选入')
      await p.getByText('取消选入',{exact:true}).waitFor()
      await p.reload()
      await p.getByText('取消选入',{exact:true}).waitFor()
      await p.getByLabel('本地筛选').fill('not-a-project')
      assert.equal(await p.locator('.candidate').count(),0)
      await p.getByLabel('本地筛选').fill('test radar')
      assert.equal(await p.locator('.candidate').count(),1)
      await p.screenshot({path:'.test-output/discover.png'})
      await p.setViewportSize({width:390,height:844})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert.deepEqual(errors,[])
      await context.close()
      console.log(prefix,'browser OK')
    }finally{host.close();store.close();db.close();journal.close();work.close()}
  }
}finally{await browser.close()}
