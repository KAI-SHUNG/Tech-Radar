# Skydive 实时桌面代理：Windows 已上线，开源替代需补安全与可测性

**关注优先级 P1** · OpenAI 于 12 月 18 日将 Skydive 扩展至 Windows，Mac 需 macOS 26。建议以开源 MVP 补齐跨平台、可审计与可复跑验收，勿把入口当实测。

来源 OpenAI · 原发 2026-12-14T18:00:00.000Z · 首次观测 2026-12-20T02:18:17.260Z · [E1](https://openai.com/index/meet-skydive)

## 决策与理由

- 官方页面顶部标注 2026-12-18 更新：Skydive 已可在 Windows 版 ChatGPT 桌面应用使用；首发时仅 macOS，Windows 属已变更事项。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745)
- 支持文档确认 Mac 需 macOS 26 或更高，Windows 通过 ChatGPT 桌面应用使用；Pro 100/200/500 在 EEA、英国、瑞士不可用，Business Premium 全球可用。 [E3](https://help.openai.com/articles/20001745)
- 官方称 Skydive 以实时桌面视频流和音频流替代截图循环，并称在 OSWorld 2.1 上约 2 分钟/任务、旧方式约 11 分钟；这是厂商自测，非独立复测。 [E1](https://openai.com/index/meet-skydive)
- 开源侧已有 Freefall、Opensky、DeskDive、Dive Makeup 等仓库自述替代品，但均未见独立复测，故 MVP 应聚焦可审计、可复跑与安全停止，而非宣称等价。 [E12](https://github.com/BOT-HARI-01/opendive#3) [E13](https://github.com/walidboulanouar/freefall#3) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) [E22](https://github.com/lymvista/DeskDive) [E23](https://github.com/web-casa/divemakeup)
- 建议立项一个拟定开源 MVP：跨平台采集与执行分离、默认只读、显式授权后执行、全程可回放审计，并给出量化验收。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745) [E13](https://github.com/walidboulanouar/freefall#3)

## 原始入口

- [Meet Skydive](https://openai.com/index/meet-skydive) · 官方订阅
- [原页内嵌视频 · YouTube](https://www.youtube.com/watch?v=suIHOhNhgao) · 演示入口
- [Help Center⁠(opens in a new window)](https://help.openai.com/articles/20001745) · 支持文档

自动调研初报 · 仅核查公开资料，未安装或运行候选项目。

## 作者演示与交互界限

- 官方原页内嵌 YouTube 视频仅从播放器字段提取，未播放或交互测试，不能视为已实测演示。 [E2](https://www.youtube.com/watch?v=suIHOhNhgao)
- 媒体报道称直播演示中 Skydive 以语音启动浏览器 2048 游戏，属媒体转述，非本次实测。 [E5](https://tech.yahoo.com/ai/chatgpt/articles/openai-wants-replace-mouse-keyboard-214020657.html#1)
- 官方支持文档描述交互界限：可指向控件、解释位置，经用户追问后才用自身光标执行；可随时 Stop 结束任务。 [E3](https://help.openai.com/articles/20001745)
- 官方称可用屏幕叠加层绘制、标注与文字回复，并可用屏幕停止按钮、双击 Esc 或快捷键退出。 [E1](https://openai.com/index/meet-skydive)
- Freefall 仓库自述提供双击 Esc 停止、API 密钥存 macOS 钥匙串、无遥测；属仓库自述，未独立验证。 [E17](https://4sysops.com/archives/developer-turns-openais-skydive-into-open-source-mac-tool-freefall/#1)

## 复现步骤

1. 前置：macOS 26+ 或 Windows 版 ChatGPT 桌面应用、符合条件的 Pro 或 Business Premium 席位；在侧边栏底部个人资料旁查找 Skydive 图标。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745)
2. 动作：Mac 上在系统设置授予屏幕录制、辅助功能或设备控制与数据访问、麦克风权限；Windows 按设置提示授权。 [E3](https://help.openai.com/articles/20001745)
3. 动作：选择未占用的快捷键（Mac 默认 Control+Space），输入或语音下达任务，观察实时执行与叠加层提示。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745)
4. 观察：任务中可随时 Stop、双击 Esc 或快捷键退出；Mac 上 X 仅最小化，需在 Dock 右键 Quit 关闭。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745)
5. 观察：Pro 与 Business Premium 的用量与 ChatGPT Work、Codex 共享，后台监听也计入；Pro 500 可用 Fastest 档。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745)

## 已有产品、版本与差异

- OpenAI Skydive：ChatGPT 桌面应用，macOS 26+ 与 Windows（12-18 更新），闭源，仅 OpenAI 模型，Pro 100/200/500 与 Business Premium 可用。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745)
- Freefall：仓库自述 MIT、macOS 14+、Python 3.11+，支持 Claude、Gemini、OpenRouter 等多模型；与 Skydive 的 macOS 26 门槛形成版本差距。 [E13](https://github.com/walidboulanouar/freefall#3) [E17](https://4sysops.com/archives/developer-turns-openais-skydive-into-open-source-mac-tool-freefall/#1) [E20](https://github.com/walidboulanouar/freefall)
- Opensky：仓库自述 MIT，macOS Apple Silicon、Linux x64、Windows，支持 ChatGPT、Gemini Live、Ollama 与 Whisper 离线；未核实实测。 [E14](https://gigazine.net/gsc_news/en/20261218-opensky#gsc.tab=0) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) [E21](https://github.com/saadkamal/opensky)
- DeskDive 自述 Rust、约 10-14 MB、Apache-2.0、stdio MCP；Dive Makeup 自述 Go、约 30 MB、macOS 14+、默认只读；均为仓库自述。 [E22](https://github.com/lymvista/DeskDive) [E23](https://github.com/web-casa/divemakeup)
- Stormrider 自述为 Windows MCP 服务器与本地视觉中枢，支持 Claude Code、Cursor、Codex 等 MCP 客户端；与 Skydive 的封闭桌面应用形态不同。 [E18](https://pypi.org/project/stormrider-mcp/#1)

## 缺项与下一步

- 缺独立复测：官方 OSWorld 2.1 的 2 分钟/任务与 17×/26× 响应加速均为厂商自测，无第三方同口径结果。 [E1](https://openai.com/index/meet-skydive)
- 缺同口径多期热度数据：仅有媒体报道称 Freefall 约 6.3k stars、Dive Makeup 250+ stars，无法计算增速。 [E15](https://eu.36kr.com/en/p/4114212328785665#1) [E19](https://www.xda-developers.com/openais-skydive-has-only-been-out-a-few-days-and-theres-already-an-open-source-alternative-for-all-oses/?via=dailydev)
- 缺工期依据：各开源仓库未提供可核实的开发工时或维护记录，一周可行性无法确认。 [E13](https://github.com/walidboulanouar/freefall#3) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) [E22](https://github.com/lymvista/DeskDive)
- 缺安全与隐私独立审计：官方称不保存屏幕图像、视频与麦克风音频，但可能保留提示转录与屏幕文本摘要，需独立核验。 [E1](https://openai.com/index/meet-skydive)
- 下一步：对 Freefall、Opensky、DeskDive 做同机同任务复跑，记录成功率、首动作延迟与停止响应，再决定 MVP 取舍。 [E13](https://github.com/walidboulanouar/freefall#3) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) [E22](https://github.com/lymvista/DeskDive)

## 优先级依据

按重要性区间下界定级，75 起 P0，40 起 P1。未知项保留区间，复刻价值单列。

### 重要性 · 60–100 / 100 · 覆盖 60%

| 维度 | 权重 | 评分 | 依据 |
|---|---|---|---|
| 工作方式改变 | 35% | 5/5 | 官方称以实时视频流与语音流替代截图循环，可在任务中随时介入改向，属完成过去不可行的工作方式改变；但为厂商声明，未独立复测。 [E1](https://openai.com/index/meet-skydive) |
| 影响面 | 25% | 5/5 | 覆盖 macOS 与 Windows 桌面用户，Pro 与 Business Premium 多群体，语音与键入两种高频场景；区域限制存在但影响面仍广。 [E1](https://openai.com/index/meet-skydive) [E3](https://help.openai.com/articles/20001745) |
| 独立验证 | 20% | 未知 | 仅有厂商自测的 OSWorld 2.1 数据与媒体转述，无独立复测，按规则缺证据必须为 null。 [E1](https://openai.com/index/meet-skydive) [E5](https://tech.yahoo.com/ai/chatgpt/articles/openai-wants-replace-mouse-keyboard-214020657.html#1) |
| 热度增速 | 20% | 未知 | 仅有单期媒体报道的 stars 数字，无同口径多期热度数据，无法判断增速。 [E15](https://eu.36kr.com/en/p/4114212328785665#1) [E19](https://www.xda-developers.com/openais-skydive-has-only-been-out-a-few-days-and-theres-already-an-open-source-alternative-for-all-oses/?via=dailydev) |

### 复刻价值 · 42–72 / 100 · 覆盖 70%

| 维度 | 权重 | 评分 | 依据 |
|---|---|---|---|
| 开源缺口 | 30% | 3/5 | 已有 Freefall、Opensky、DeskDive 等开源替代仓库自述，但均缺独立复测与安全审计，存在可复现的局部缺口。 [E13](https://github.com/walidboulanouar/freefall#3) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) [E22](https://github.com/lymvista/DeskDive) |
| 真实需求 | 25% | 3/5 | 社区有 macOS 15 支持请求等具体用户反馈，但仅见单一帖子，未形成多群体持续反馈。 [E8](https://community.openai.com/t/please-support-skydive-on-macos-15-sequoia-for-apple-silicon-macs/1431360/4#1) |
| 一周可行性 | 20% | 未知 | 各开源仓库未提供可核实的开发工时或维护记录，一周可行性无依据。 [E13](https://github.com/walidboulanouar/freefall#3) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) |
| 可测试性 | 15% | 3/5 | 官方给出 OSWorld 2.1 基准与任务耗时，Freefall 提供离线基准脚本，可定义可重复验收步骤，但缺公开用例与统一基准。 [E1](https://openai.com/index/meet-skydive) [E13](https://github.com/walidboulanouar/freefall#3) |
| 维护可承受性 | 10% | 未知 | 开源仓库均为新近发布，无维护成本验证记录，依赖模型接口与平台权限模型可能频繁变更。 [E13](https://github.com/walidboulanouar/freefall#3) [E16](https://github.com/saadkamal/opensky?via=dailydev#1) [E22](https://github.com/lymvista/DeskDive) |

## 公开证据与核查边界

- [E1](https://openai.com/index/meet-skydive) Meet Skydive · 官方订阅 · 已读取页面或接口
- [E2](https://www.youtube.com/watch?v=suIHOhNhgao) 原页内嵌视频 · YouTube · 演示入口 · 从页面提取，未播放
- [E3](https://help.openai.com/articles/20001745) Help Center⁠(opens in a new window) · 支持文档 · 已读取页面或接口
- [E5](https://tech.yahoo.com/ai/chatgpt/articles/openai-wants-replace-mouse-keyboard-214020657.html#1) OpenAI Wants to Replace Your Mouse, Keyboard With Skydive Voice Agent · 发布与演示 · 仅检索摘要，未核验原页
- [E8](https://community.openai.com/t/please-support-skydive-on-macos-15-sequoia-for-apple-silicon-macs/1431360/4#1) Please support Skydive on macOS 15 Sequoia for Apple silicon Macs - ChatGPT / Feature requests - OpenAI Developer Community · 发布与演示 · 仅检索摘要，未核验原页
- [E12](https://github.com/BOT-HARI-01/opendive#3) GitHub - BOT-HARI-01/opendive: Open-source Skydive alternative: a voice and screen desktop agent for Linux, macOS, and Window · 竞品线索 · 仅检索摘要，未核验原页
- [E13](https://github.com/walidboulanouar/freefall#3) GitHub - walidboulanouar/freefall: The #1 open-source alternative to OpenAI Skydive. Talk, it clicks. Voice + screen agent fo · 竞品线索 · 仅检索摘要，未核验原页
- [E14](https://gigazine.net/gsc_news/en/20261218-opensky#gsc.tab=0) Opensky is an open-source tool that does the same thing as OpenAI's Skydive for free on macOS, Windows, and Linux. It allows  · 竞品线索 · 仅检索摘要，未核验原页
- [E15](https://eu.36kr.com/en/p/4114212328785665#1) OpenAI Skydive Reverse-Engineered Post-Launch: Hits 6.3k GitHub Stars at Lightning Speed · 竞品线索 · 仅检索摘要，未核验原页
- [E16](https://github.com/saadkamal/opensky?via=dailydev#1) GitHub - saadkamal/opensky: The best open-source alternative to OpenAI Skydive for macOS, Windows and Linux. Control your des · 竞品线索 · 仅检索摘要，未核验原页
- [E17](https://4sysops.com/archives/developer-turns-openais-skydive-into-open-source-mac-tool-freefall/#1) Developer turns OpenAI’s Skydive into open-source Mac tool Freefall – 4sysops · 竞品线索 · 仅检索摘要，未核验原页
- [E18](https://pypi.org/project/stormrider-mcp/#1) stormrider-mcp - Support Python for everyone by grabbing a 30% discount on PyCharm- ALL proceeds go to the Python Software Fo · 竞品线索 · 仅检索摘要，未核验原页
- [E19](https://www.xda-developers.com/openais-skydive-has-only-been-out-a-few-days-and-theres-already-an-open-source-alternative-for-all-oses/?via=dailydev) OpenAI’s Skydive has only been out for a few days, and there’s already an open-source alternative for all OSes · 竞品线索 · 仅检索摘要，未核验原页
- [E20](https://github.com/walidboulanouar/freefall) walidboulanouar/freefall · 仓库元数据 · 已读取页面或接口
- [E21](https://github.com/saadkamal/opensky) saadkamal/opensky · 仓库元数据 · 已读取页面或接口
- [E22](https://github.com/lymvista/DeskDive) lymvista/DeskDive · 仓库元数据 · 已读取页面或接口
- [E23](https://github.com/web-casa/divemakeup) web-casa/divemakeup · 仓库元数据 · 已读取页面或接口

核查于 2026-12-20 UTC · 证据版本 `r-4a7a104e75e9343b372f7298` · 配置 v7 · deepseek-flash · radar-judge-v2

[阅读 AI 实施规格](http://127.0.0.1:4173/reports/live-8611c4eed558b8fd98a5b43a/revisions/r-4a7a104e75e9343b372f7298/ai)