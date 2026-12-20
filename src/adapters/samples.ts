import { readFileSync } from 'node:fs'
import type { ReportPair, Summary } from '../domain/report.ts'

function source(name: string) {
  return readFileSync(new URL('../../docs/examples/skydive/' + name, import.meta.url), 'utf8').replaceAll('\r\n','\n')
}

// Local excerpts from the supplied research, not additional live discoveries.
const excerpts = [
  {
    id:'valen', name:'Open Skydive', source:'Valen Team', symbol:'pointer', priority:'P1', topic:'桌面智能体',
    title:'Open Skydive 的普通话纠错能力',
    body:'通过离线练习画布，观察桌面助手如何处理目标变更。',
    url:'https://github.com/Valen-Team/open-skydive/releases/tag/v0.6.1',
    demo:'https://valen-team.github.io/open-skydive/demo/',
    finding:'练习页两次点击后从 A4、A5 改选到 C4、C5、C6。它只证明页面能更新选择，未验证语音取消。',
    check:'分别回放单句纠词、跨动作改口和超时，检查计划提交前是否等到新目标。'
  },
  {
    id:'amphion', name:'AmphionLive', source:'Amphion Team', symbol:'sound', priority:'P1', topic:'实时语音',
    title:'AmphionLive 的全双工语音交互',
    body:'用开放语音模型探索实时打断与桌面任务委派。',
    url:'https://github.com/AmphionTeam/AmphionLive',
    demo:'https://amphionlive.github.io/',
    finding:'已核对中文对话入口，未启用麦克风。维护者的桌面研究预览以 macOS 和 Chrome 为主要参考环境。',
    check:'固定音频和工具定义，分别记录语音识别、路由和真实应用完成操作的时间。'
  },
  {
    id:'thinkflow', name:'openSkydive', source:'ThinkFlowLab', symbol:'layers', priority:'P2', topic:'跨平台工具',
    title:'跨平台桌面控制与多模型适配',
    body:'对比脚本演示与真实桌面任务的执行边界。',
    url:'https://github.com/ThinkFlowLab/openSkydive/releases/tag/v0.2.0',
    demo:'https://github.com/ThinkFlowLab/openSkydive#what-it-can-do',
    finding:'演示模式按脚本播放。实时语音提案需要与正式版本区分，无法据演示推算成功率。',
    check:'分别运行脚本模式和真实后端，核对控件写入日志。平台缺失时记录未测。'
  }
] as const

export function samples():ReportPair[] {
  const b = JSON.parse(source('brief.json'))
  const sky:ReportPair = {
    reportId:'skydive', revision:b.evidenceRevision, projectId:b.id, evidenceRevision:b.evidenceRevision,
    checked:b.asOf, generatedAt:b.asOf+'T09:28:00Z', configRevision:'sample-1',
    priority:b.priority.tracking, source:'OpenAI', name:'Skydive', symbol:'orbit', topic:'桌面智能体',
    title:'Skydive 已登陆 Windows', body:'已有开源实现支持普通话纠词。建议先测执行中改口能否阻止旧动作继续写入。',
    human:source('01-human.md'), ai:source('02-ai.md'), sample:true
  }
  const related = excerpts.map((x,i):ReportPair => {
    const revision = x.id+'-excerpt-r1'
    const meta:Summary = {
      reportId:x.id, projectId:'example.'+x.id, revision, evidenceRevision:revision,
      configRevision:'sample-1', generatedAt:b.asOf+'T0'+(8-i)+':00:00Z', checked:b.asOf, sample:true,
      name:x.name, source:x.source, priority:x.priority, topic:x.topic, symbol:x.symbol,
      title:x.title, body:x.body
    }
    return {
      ...meta,
      human:`# ${x.title}

**${x.body}** ${x.finding}

[查看项目](${x.url}) · [演示入口](${x.demo}) · [查看 AI 规格](02-ai.md)

## 如何验证

${x.check}

这是从 Skydive 调研材料整理的阅读样例，优先级仅用于演示筛选。

**证据版本** \`${revision}\``,
      ai:`# ${x.name} · 对照试验规格

\`\`\`json
${JSON.stringify({projectId:meta.projectId,evidenceRevision:revision,asOf:meta.checked},null,2)}
\`\`\`

## 输入与目标

采用[项目说明](${x.url})对应的实现和固定的合成输入。${x.check}

## 执行和验收

1. 锁定版本与输入，在隔离环境中验证可用能力。
2. 回放用例，分别记录时间线和独立观测到的结果。
3. 输出环境清单、事件日志与报告。缺失前置条件时停止，保留未验证结论。

此为调研摘录，尚未执行。[返回决策报告](01-human.md)`
    }
  })
  const firstRevision = 'skydive-20261218-r1'
  const first:ReportPair = {
    ...sky,revision:firstRevision,evidenceRevision:firstRevision,
    generatedAt:'2026-12-18T12:00:00Z',checked:'2026-12-18',
    title:'Skydive 桌面交互初报',body:'先核查 Windows 支持情况及现有开源实现，再评估复刻优先级。',
    human:`# Skydive · 模拟初报

此历史版本用于演示通知回溯，由现有调研材料整理。并非发布当天的实时记录。

[官方原文](https://openai.com/index/meet-skydive/) · [查看 AI 规格](02-ai.md)

## 待确认

原版已更新平台支持范围。需要分别核对语音纠词和正在执行的操作如何中断，再判断是否值得独立开发。

**证据版本** \`${firstRevision}\``,
    ai:`# Skydive · 初步核查方案

\`\`\`json
${JSON.stringify({projectId:sky.projectId,evidenceRevision:firstRevision,asOf:'2026-12-18'},null,2)}
\`\`\`

对照官方帮助页和已有开源发行说明，列出平台、输入方式与纠错能力。仅整理证据，无法核验的能力保持未知。

[返回初报](01-human.md)`
  }
  const previous = JSON.parse(source('r2/brief.json'))
  const r2 = {...sky,revision:previous.evidenceRevision,evidenceRevision:previous.evidenceRevision,
    human:source('r2/01-human.md'),ai:source('r2/02-ai.md')}
  return [{...sky,generatedAt:b.asOf+'T10:00:00Z'},...related,r2,first]
}
