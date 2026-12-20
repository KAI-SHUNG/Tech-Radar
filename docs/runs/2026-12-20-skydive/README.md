# 2026-12-20 · 从官方订阅发现 Skydive

[决策报告](01-human.md) · [AI 实施规格](02-ai.md) · [通知截图](notification.png) · [运行记录](trace.json) · [本机打开通知](http://127.0.0.1:4173/reports/live-8611c4eed558b8fd98a5b43a/revisions/r-4a7a104e75e9343b372f7298?preview=1)

两份 Markdown 取自当前版本的下载接口。通知只由本地模拟接收端接收。完整证据快照、筛选结果及两个历史版本保存在本机数据库。

## 来源与输入

配置 v7 沿用桌面智能助手、实时语音两个主题。本次先检查了公开 RSS 的连通性和内容，随后由服务定时器自行轮询并筛选。没有给筛选器输入待测产品名、历史手动搜索、预期仓库或示例报告。由于调试时已看过源内容，本次不作为未知产品盲测。

| 公司 | 建立基线的新增记录 | 进入 7 天筛选 |
|---|---:|---:|
| [OpenAI](https://openai.com/news/rss.xml) | 1479 | 22 |
| [Google](https://blog.google/innovation-and-ai/technology/ai/rss/) | 20 | 9 |
| [Apple](https://developer.apple.com/news/rss/) | 149 | 4 |
| [Microsoft](https://blogs.microsoft.com/feed/) | 10 | 0 |

Microsoft 获取成功，最新条目为 12 月 8 日，早于本次窗口。模型在 35 条公告中识别出 Skydive 与 GPT-Live-1.2，按本批策略调研第一项。

## 时间线（UTC）

- 12 月 14 日 18:00，OpenAI 发布 [Meet Skydive](https://openai.com/index/meet-skydive/)。12 月 18 日原文更新了 Windows 状态。
- 12 月 20 日 02:18:17，首次观测到该订阅第 17 条。02:18:22 完成语义筛选，之后才从原文产品名构造网页与仓库补查请求。02:18:35 发布[初版](http://127.0.0.1:4173/reports/live-8611c4eed558b8fd98a5b43a/revisions/r-cd2330523245f57f76fb8cf5)。从本机首次观测到初报约 18 秒，无法据此证明从原发到发现的时延。
- 初版未突出 Windows 更新，遗漏延迟加载的播放器，把缺少独立复测记成零分。改进通用提取和评分校验后，对同一自动入选事件触发一次补查。02:20:49 发布[补查版](http://127.0.0.1:4173/reports/live-8611c4eed558b8fd98a5b43a/revisions/r-4a7a104e75e9343b372f7298)。包含[原页内嵌直播回放](https://www.youtube.com/watch?v=suIHOhNhgao)和[官方支持文档](https://help.openai.com/articles/20001745)。未播放视频、安装客户端或做交互实测。设计指标只供未来验收使用。

## 验证与预算

首次筛选、初报与补查共使用 7 次 DeepSeek 请求和 2 次 GitHub 请求，日配额计数分别从 14 增至 21、30 增至 32。Chrome 从发现页打开通知，点击进入固定人读版并切换到同版 AI 规格，验证两个下载响应均含同一版本号。390 像素宽度检查通过。
