# Tech-Radar 技术路线与选题方法

后续迭代按 [F09–F20 全球发现与机会判断](GLOBAL-DISCOVERY.md) 推进。区分无关键词原始线索、定向检索、模型筛选和获准调研。社区内容不产生自动调研授权。

方案日期 2026-12-19 · 初版假设为个人或小团队、自托管，先覆盖软件产品和可由软件验证的技术能力。

开发约定见 [AGENTS.md](../AGENTS.md)。当前按[网页版实现路径](IMPLEMENTATION.md)推进。第 3.1 和第 5 节留作后续研发端设计，当前不启动实验、代码生成或开源发布。

每个入选项目交付两份文档。Skydive 的样例为 [01 · 人读决策报告](examples/skydive/01-human.md) 和 [02 · AI 实施规格](examples/skydive/02-ai.md)。搜索与时效设计见第 2.1 至 2.3 节。

**当前交付目标是点开一条简报就能读懂一个产品。** 用户在网页[设置关注方向与官方来源](CONFIGURATION.md)，雷达按配置发现、筛选和调研热点。完成双文档挂载后，通过已启用的通道发送[标题、简报与当版文档地址](WEB.md)。Skydive 是演示选题方法的样例，其技术方案留给后续执行器。

## 1. 用 Skydive 检查选题逻辑

| 时间 | 当时可以查到的信号 | 雷达应该怎样处理 |
|---|---|---|
| 12 月 14 日 | [OpenAI 发布 Skydive](https://openai.com/index/meet-skydive/)，可用语音和文字操作桌面，执行中还可纠正方向 | 登记为 ChatGPT 的新增功能。提取“观察桌面、执行动作、实时打断、纠错”四种可测试能力 |
| 12 月 16 日 | [AmphionLive](https://github.com/AmphionTeam/AmphionLive) 公布 VoiceControl-9B 和 macOS 桌面端 | 为同一能力添加实现候选，调研语音和桌面操作两部分分别能复用什么 |
| 12 月 17–18 日 | [Valen v0.5.0](https://github.com/Valen-Team/open-skydive/releases/tag/v0.5.0) 提及普通话纠词，[v0.6.1](https://github.com/Valen-Team/open-skydive/releases/tag/v0.6.1) 继续改进纠错等待 | 把“缺少中文支持”细分为“识别阶段纠词”和“执行阶段取消”。优先实测后者 |
| 12 月 18 日 | [原发布页新增 Windows 支持说明](https://openai.com/index/meet-skydive/) | 把“官方缺少 Windows 版”标记为已过期。更新已有立项单，保留旧版本和变更理由 |
| 12 月 19 日调研 | [ThinkFlowLab/openSkydive](https://github.com/ThinkFlowLab/openSkydive) 已声明支持语音、Windows、多模型和 MCP。[PR #171](https://github.com/ThinkFlowLab/openSkydive/pull/171) 还提出了实时语音接口 | 分开记录发布版、开发分支和提案。优先复测已有实现，避免重复开发 |

这是根据公开材料回顾的时间线。真实回测只允许使用截止当时已经存档的内容。今天的 README 和后来更新的官网不能证明发布当天就能探测到全部信息。

**我会把第一个项目定为“中文语音打断与桌面操作测试集”，再依据跑分决定是否做开源组件。** 例如在测试表格逐行填 30，第一行结束时说“停，剩下两行改成二十”。验收程序既要读到 `[30,20,20]`，也要核对取消后是否仍派发过期动作。每个后端先试 30 次，记录成功率、误停、漏停和延迟分位数。详见[可机器读取的示例立项单](examples/skydive/brief.json)。

可用 [sherpa-onnx 的中文流式模型](https://k2-fsa.github.io/sherpa/onnx/pretrained_models/online-transducer/index.html) 做本地识别，以 [agent-desktop](https://github.com/vercel-labs/agent-desktop) 的 Windows UI Automation 接口操作测试应用。先用文本事件验证取消逻辑，然后加入音频。检测到人声先暂停派发，确认改口后递增指令版本，丢弃迟到的旧计划。已经发出的动作要重新观察结果，不能假定已撤销。这个范围只验证实时纠错体验，未覆盖原产品的连续视频与端到端语音模型。

如果基线暴露出稳定缺口，按三版交付一个可独立运行的开源桌面助手。

| 版本 | 用户能做什么 | 实现重点 |
|---|---|---|
| v0.1 | 按快捷键，对一个指定窗口下中文指令，能看到下一步并随时停止 | 流式识别 → 结构化动作 → 本地权限检查 → 操作后读取控件状态。先支持聚焦、填写和选择 |
| v0.2 | 在操作中途改口，助手可以保留已完成的进度并执行新指令 | 将语音输入、规划和动作队列分开。用录音和延迟注入重现过期动作，在同一测试集比较两个模型后端 |
| v0.3 | 把这套能力接到自己使用的 Agent 中 | 独立桌面应用与 MCP 插件共用同一个受控执行器。发布示例任务、兼容性矩阵、安装包构建方法和演示 |

写代码的 Agent 可以耗时数分钟。产品运行时的暂停键和动作取消直接走本地控制逻辑，不能依赖编码 CLI 启动或模型回包。

## 2. 从信号到网页简报

```mermaid
flowchart LR
    A[关注主题] --> B[主动检索]
    A --> C[订阅关系]
    D[官方与社区来源] --> C
    C --> E[增量采集]
    B --> F[证据去重与事件识别]
    E --> F
    F --> G[主题匹配与优先级排序]
    G --> H[只读调研与证据版本]
    H --> I[人读报告]
    H --> J[AI 实施规格]
    I --> K[同版校验与网页挂载]
    J --> K
    K --> L[可读性检查]
    L -->|通过且允许投递| M[标题、简报、文档地址]
    L -->|失败| N[保持上一版并记录原因]
```

## 2.1 消息搜索路线

已知产品靠订阅和差异检测，未知产品靠社区新帖与中英文搜索。出现高价值事件后，立即围绕该事件找原始发布、Demo 和已有实现。调度服务持续运行，模型只处理有变化或值得深挖的候选。以下是可编辑的初始建议。来源、主题和检索词从当前配置读取，实际频率遵循各站点限制。

| 来源 | 检索方式 | 触发与补查 |
|---|---|---|
| 官方发布与频道 | 关注厂商公告、更新日志、帮助中心、下载页和官方频道。支持时用 [WebSub](https://www.w3.org/TR/websub/) 或 [YouTube 频道推送](https://developers.google.com/youtube/v3/guides/push_notifications) | 推送到达即入库。无公网回调时直接轮询。重点 RSS 每 5 分钟，普通源每 30 分钟 |
| 既有页面的修改 | 监控正文、版本、平台、试用条件和演示链接变化。用 [changedetection.io](https://github.com/dgtlmoon/changedetection.io) 处理动态页面，必要时用 [RSSHub](https://github.com/DIYgod/RSSHub) 补订阅 | 热点发布后 72 小时内每 15 分钟复查相关页面，之后每天。保留更新前后的差异 |
| 新产品与长尾团队 | [Show HN 和最新帖子](https://github.com/HackerNews/API)、开发者社区、手工链接和垂直媒体。按能力词找新名字，不设最低投票数 | HN 每 5 分钟，其他社区每 30–60 分钟。新发现的团队进入候选订阅表 |
| 开源仓库与模型 | [仓库搜索](https://docs.github.com/en/search-github/searching-on-github/searching-for-repositories) 按创建和更新时间找新项目。重点仓库直查 [Releases](https://docs.github.com/en/rest/releases/releases)、Issues、PR，模型另查 Hugging Face | 重点仓库每 15 分钟。具备[相应权限](https://docs.github.com/en/webhooks/using-webhooks/creating-webhooks)时接 Webhook。GitHub [公共 Events](https://docs.github.com/en/rest/activity/events) 可延迟 30 秒至 6 小时，仅用于补查 |
| 公开网络检索 | `SearchProvider` 可接 [SearXNG](https://github.com/searxng/searxng) 或 [Brave Search API](https://api-dashboard.search.brave.com/documentation/services/web-search)。记录查询词、语言、时间窗、页码和命中 URL | 重点主题每小时滚动查近 24 小时，每天补查近 7 日。已有竞品检索取消时间限制，避免漏掉成熟产品 |

[Product Hunt API](https://www.producthunt.com/v2/docs) 可作为可选来源，官方对商业用途有限制。每个源记录上次成功时间、采集数量、限流与错误。采集失败时标为数据缺失，避免把断流当成降温。

### 命中后并行补全四类证据

| 目标 | 以 Skydive 为例的查询 | 应取得的原始材料 |
|---|---|---|
| 确认发布 | `site:openai.com "Skydive"`、`site:help.openai.com Skydive Windows` | 官方公告、帮助页、发布和变更日期、实际可用范围 |
| 找演示 | `"OpenAI Skydive" demo walkthrough`、`Skydive 发布会 演示 中文`、产品名加 `live demo` | 解析官网嵌入视频、官方频道、项目 README、Release 附件、项目站和在线试用页。保存媒体直链及原文回退链接 |
| 找已有产品 | `"Skydive" open source alternative`、`实时语音控制桌面 打断`、`voice desktop control mid-task interruption` | 按品牌词和功能词分别找商业产品、系统原生功能、开源仓库和模型。追查版本与可运行条件 |
| 验证差异 | `repo:Valen-Team/open-skydive correction`、`repo:ThinkFlowLab/openSkydive voice` | 区分正式发布、开发分支、提案和独立实测。追到具体操作步骤和失败条件 |

搜索摘要只用于找原文。候选入选即查一次，随后在 1、6、24、72 小时及开工前复查。与固定轮询重合时共用抓取结果。Demo 去重按视频 ID、规范 URL 或同一附件标识，保留语言、版本、访问条件和验证状态。找不到演示时说明查过哪些入口，记录下次复查时间。

### 事件合并和证据

1. 记录来源 URL、发布者、发布时间、首次观测时间、采集时间、内容哈希、证据片段和版本。保留同 URL 的正文变更，过滤导航和日期噪声。
2. 用“厂商 + 产品 + 功能”识别实体，另用版本和变化类型识别事件。例如 [Skydive 云平台](https://www.skydive.com/blog/introducing-skydive/) 和 [Skydive 网络分析器](https://skydive.network/) 都不能并入 OpenAI。相同实体的新增平台属于后续事件。
3. 重复转载归到同一原始来源。区分官方声明、作者自述、独立实测、社区诉求、模型推断。每项事实关联证据 ID，未查到的字段填 `unknown`。
4. 先用规则去重，再由模型基于证据生成摘要、判别同一事件并按 rubric 评分。独立仓库、独立工具和不同事件应分开。结果按记录在榜单中聚合，原始证据不删除。仓库名相似度和 Star 数都不能代替试跑。

### 分开排“值得关注”和“值得开工”

F06 使用版本化 LLM-as-a-judge rubric。一次评审最多取 12 个不同 URL 的公开材料节选，不提交凭据来源。每项按 0、3、5 三个语义锚点和中间档判断，必须说明理由并引用已确认同一事件的材料编号。缺证据留空。已评分项的权重乘分数除以 5 后求和即下界，上界再加未知项权重。覆盖率为已评分权重和。区间表示证据缺口，不是统计置信区间。模型、量表版本、日期、配置版本、证据及归并理由随评审保存。结果仅作初筛，后续需核验出处。

以下是可修改的初始规则，未用历史数据拟合。每项打 0–5 分，保留依据，按权重折算成百分制。

| 排名 | 评分项与权重 | 如何使用 |
|---|---|---|
| 重要性 | 用户工作方式改变 35%、影响面 25%、独立验证 20%、同来源同时间窗热度增速 20% | 官方明确发布关键能力时先快报，热度未知也能入选。每天另留一个长尾观察位 |
| 项目价值 | 可复现的开源缺口 30%、真实用户需求 25%、一周内完成核心体验的可能性 20%、可测试性 15%、后续维护可承受性 10% | 分数用于排序。缺口、需求或可行性未知就先给出验证实验，不能直接自动开工 |

缺项时显示已知权重占比和得分区间，避免精确数字掩盖不确定性。高影响但严重依赖专有模型的产品可建议评测、适配器或局部实验。已有项目满足需求就记录复用方案。报告应尽量说清“哪个用户、哪件事、现有实现哪里失败、如何验收”。当前不创建开发任务。

## 2.2 如何检验时效性

首版以最近 7 天的 P95 衡量速度，同时报告有效样本数、缺少时间戳的条数、超时和漏报。以下均为设计目标，尚未上线测量。无法约束的延迟包括上游晚发、搜索引擎索引、站点限流和本机离线。

| 环节 | 起止时间 | 首版目标 |
|---|---|---|
| 重点订阅发现 | 精确发布时间 `publishedAt` 至首次观测 `firstSeenAt` | P95 ≤ 10 分钟，统计对象为五分钟轮询或支持推送的重点源 |
| 重点事件快报 | 首次观测至人读初报 `firstBriefAt` | P95 ≤ 5 分钟。先放原文、变化、初步优先级和缺项，标出待核验内容 |
| 入选后的两份文档 | 入选 `selectedAt` 至两份同版文档可读 `pairReadyAt` | P95 ≤ 30 分钟。证据缺失时标为不完整，同时统计缺项比例。另报从首次观测到入选的等待时间 |
| 覆盖率 | 24 小时内命中的重点事件数 ÷ 人工独立核对的同窗重点事件数 | 试行目标 ≥ 95%。把完全没发现的发布计入分母，按来源列出漏报 |

只有日期的公告不能填成零点发布。旧页面改版若无精确更新时间，记录上次未变和首次发现变更的时间区间，单列版本延迟。首次观测永不被重抓覆盖。各时点存 UTC，面向读者显示时区。

1. **降重与补漏。** 每源单独保留游标、ETag、最近成功时间和应检时间。[条件请求和限流处理](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api) 按来源实现。只有记录入库后才推进游标。增量查询覆盖上次成功点前一小时，按 ID 和内容摘要去重，长时间离线后从旧游标分页追平。
2. **故障可见。** 推送先落库再应答。[GitHub 不会自动重投失败通知](https://docs.github.com/en/webhooks/using-webhooks/handling-failed-webhook-deliveries)，保留轮询对账。连续两个周期未成功就显示“来源过期”和最后成功时间，按限流头或退避计划重试。分析任务不能阻塞采集。
3. **复核。** 每天从官方发布目录和独立维护的清单核对过去 24 小时。对漏报、晚到、同页更新和链接失效分别记原因。回放测试要覆盖延迟两小时入索引、重复推送、429、断网重启、同页新增平台、脚本视频和付费试用页。

## 2.3 每个项目只交付两份文档

内部 `brief.json` 保存证据和判断。两份 Markdown 从同一 `projectId + evidenceRevision` 渲染，先校验再一起切换当前版本。初报只更新人读文档的草稿状态，正式成对版本保留到下一版就绪。新信息推翻原有前提时，立即将旧规格标记为待复核，不能据此新增开发任务。

| 输出 | 必备内容 | 质量检查 |
|---|---|---|
| [01-human.md · 决策报告](examples/skydive/01-human.md) | 核查时间、原产品能力、跟踪和开发优先级、官方演示、可操作 Demo、使用门槛、实测步骤、现有产品与差异 | 每类演示给可点击入口或缺失原因。标出原版、第三方实现、模拟、剪辑及实测范围。P0 立即核查，P1 本轮验证，P2 暂缓 |
| [02-ai.md · 实施规格](examples/skydive/02-ai.md) | 机器可读元数据、目标与排除项、版本和依赖、组件输入输出、主流程、错误处理、任务顺序、预期效果、验收和交付物 | 能从干净工作区复现，目标和实测分开。每项核心能力至少有一个场景和可观测结果。没有授权不得开工 |

发现新演示、竞品版本、付费条件或失败证据时重评优先级，保留变化理由和原始来源。网页返回成功只证明能访问。播放器、登录门槛和实际交互分别记录。同一事件重复出现不重复生成。正式文档与旧规格之间的差异进入任务调度检查。

## 3. 多家 Harness、CLI 和 API 如何解耦

建议用 **TypeScript + Node.js + SQLite + Zod** 做模块化单体，CLI 和定时任务共用一套核心逻辑。原始快照、补丁和报告存文件，SQLite 管索引、任务状态、租约、成本与重试。先输出 Markdown 和 JSON。多机并发成为实际需求时再换 PostgreSQL 和独立 worker。

Harness 负责维护会话、调用模型、选工具、改代码和处理失败。CLI、SDK、HTTP、ACP 都可以是访问 Harness 的方式。模型 API 也可以只返回一次推理结果。因此在内部把任务、模型、执行环境分别建模。

| 接口 | 职责 | 推荐接入 |
|---|---|---|
| `SourceAdapter` | 按游标拉取信号，返回原始证据和新游标 | RSS、HTTP、GitHub、手工 URL |
| `SearchProvider` | 输入查询词、语言、日期范围和游标，返回候选链接、摘要、时间线索及下一页 | 可替换的通用搜索、站内检索或自托管服务。摘要回到原页核验 |
| `ModelProvider` | 给定输入和输出 Schema，做抽取、归类、比较、审阅 | [Vercel AI SDK](https://ai-sdk.dev/docs/foundations/providers-and-models) 的各家 provider 或自托管兼容端点，配合 [Zod 校验](https://ai-sdk.dev/docs/ai-sdk-core/generating-structured-data) |
| `AgentRunner` | 接受任务包，管理会话、权限请求、取消、差异和产物 | ACP、原生 CLI、厂商 SDK 或远程 Agent API |
| `Workspace` | 分配隔离工作区，约束网络、目录、凭据、资源与生命周期 | 一次性容器、依赖原生桌面的虚拟机、受控远端 worker |
| `Verifier` | 在独立环境执行固定用例，检查产物和副作用 | 单元测试、端到端测试、性能回放，按项目类型替换 |
| `ToolProvider` | 给不同 Agent 提供统一的只读证据检索、仓库对比等工具 | 初期直接读任务包，跨工具共享时再用 [MCP](https://modelcontextprotocol.io/docs/learn/architecture) |

### 推荐的接入顺序

当前只走 API。默认用 [DeepSeek Search](https://api-docs.deepseek.com/zh-cn/guides/search/) 返回结构化结果，与 GitHub 仓库检索并行。TypeScript 服务控制查询、预算、合并、重试与审计。F07 通过受限 HTTPS 读取正文，结合网页和仓库元数据，用模型 API 生成双文档。F08 从公开官方公告辨认有证据的新品和能力更新，再对照用户的关注说明。允许无关键词的开放主题，定向关注可以与之并存。所有语义命中都可在候选列表查阅，确认原文产品名后才允许按产品名补查。自动发现验收单列发布时刻、首次观测、基线标记、命中来源、筛选和版本记录。基线回溯不计入实时延迟。搜索和推理分别注册，可替换不同厂商。缺密钥或服务失败时独立记录，其他渠道继续。保留 AgentRunner 接口，运行时不装配 Harness，不启动 CLI。下列方式仅为未来扩展。

1. **用 [acpx](https://github.com/openclaw/acpx) 验证多家工具。** 它提供无界面 ACP 客户端，可选 Codex、Claude Code、Gemini CLI、OpenCode 等，支持一次性任务、会话和 NDJSON 事件。需要分别准备相应客户端或适配器和认证。项目仍在 1.0 之前，锁定版本且只在适配层解析其输出。
2. **想精细控制交互时接 [ACP TypeScript SDK](https://github.com/agentclientprotocol/typescript-sdk)。** [OpenCode](https://opencode.ai/docs/acp/) 可用 `opencode acp`，[Codex ACP](https://github.com/agentclientprotocol/codex-acp) 和 [Claude Agent ACP](https://github.com/agentclientprotocol/claude-agent-acp) 有专门适配器。记录协议版本，逐项探测能力。ACP 处理客户端与编码 Agent 的会话，MCP 提供可调用的工具和资源。
3. **保留原生接入。** 需要专属选项时可用 [Codex 的 `codex exec --json`](https://developers.openai.com/codex/noninteractive/) 或 [Claude Code 的 `claude -p --output-format stream-json --verbose`](https://code.claude.com/docs/en/headless)。远端 Agent API 由单独的 HTTP 适配器处理提交、查询、取消和下载补丁。只有模型 API 时，可通过 [OpenCode 的自定义模型配置](https://opencode.ai/docs/providers/) 提供编码循环，先检验工具调用能力。
4. **允许只装 CLI 的用户使用雷达。** 让只读 Runner 完成抽取，结果同样经过 Schema 和证据校验。禁止写入和外部工具，在独立工作区读取最少材料。接口不支持限制且环境也无法落实时，拒绝派发该任务。

下例展示 Tech-Radar 自己的路由配置草案。各适配器负责转换为对应工具的调用参数。

```yaml
routes:
  extract:  { adapter: model, provider: local-compatible, schema: event.v1 }
  research: { adapter: acpx, agent: claude, policy: evidence-readonly }
  build:    { adapter: acpx, agent: opencode, policy: workspace-write }
  review:   { adapter: native-cli, agent: codex, policy: diff-readonly }
  verify:   { adapter: test-runner, suite: desktop-interrupt-v1 }
```

核心代码只使用下面的接口。阶段名称、供应商和任务输入分别保存，配置里仅引用凭据名称。

```ts
interface AgentRunner {
  capabilities(): Promise<Capabilities>
  run(task: TaskBundle, signal: AbortSignal): AsyncIterable<RunEvent>
}
```

- `TaskBundle` 包含任务 ID、规格版本、基准提交或空项目模板、证据摘要、允许写入的目录、所需能力、预算、超时和交付物。任务包里不放厂商私有会话记录。
- `RunEvent` 统一记录开始、进度、权限请求、产物、用量和终态。未知费用留空，订阅制工具另记墙钟时间。缺少硬预算能力时按时间、轮数限制，并明确标记无法保证金额上限。
- 切换工具时从固定提交、已保存的补丁、测试结果和剩余问题重新启动。补丁附带验收状态，未验收的改动必须重新验证。遇到超时先停止旧尝试，回收工作区并核对副作用。凭据、权限或工具能力不足时返回阻塞原因，禁止自动扩大权限。
- 用 `projectId + stage + inputRevision + trialId` 唯一标识逻辑任务。开发阶段的输入版本包含规格、验收条件和基准提交。普通执行的试验编号固定，显式对比实验才分配不同编号。`runnerConfigHash` 只记在执行尝试上，切换厂商不额外创建任务。

## 3.1 后续预留 · 消息到达后，谁决定开工

**采用事件触发、任务队列执行。** 收件服务和调度器可以常驻，Agent 按任务启动。首版用同一进程中的模块和 SQLite 实现。无需为每条新闻启动会话，也无需用户一直在线。

| 消息 | 谁产生 | 谁处理 | 能否启动工作 |
|---|---|---|---|
| `SignalReceived` | 采集器或手工提交入口 | 事件处理器 | 自动归档、去重和初筛。符合选题规则时，由调度器安排只读调研 |
| `UserCommand` | 已验证身份的用户入口 | 调度器 | 按指令确定项目、阶段和权限。明确要求执行就直接排队。只询问可行性则返回分析 |
| `TaskReady` | 调度器 | Worker | 按任务 ID 回读可信任务记录，成功领取且授权有效后立即启动 |
| `RunEvent` | Runner 或独立验收器 | 调度器 | 记录进度和结果。按原授权推进流程，不能由 Agent 自行增加任务范围 |

### 自动工作的界限

- **默认自动调研。** 重点厂商发布实质性新能力时立即进入只读调研队列，其他来源每天选前三项。已调研的同一事件版本复用结果。执行前检查已配置的调用预算，预算耗尽时只保留候选。调研可通过受限工具检索公开资料，禁止运行抓到的代码。
- **明确指令直接开工。** 用户选中一份立项单并要求开发，就把指令和当时的规格版本一起保存。调度器在额度内连续安排实现、独立验收和最多两轮修复。没有独立的二次确认步骤。关键输入缺失时只询问会影响执行的部分。
- **可选预授权。** 希望无人值守时，可以事先限定允许的项目或模板、阶段、资源、网络、单次及每日预算、有效期。例如仅允许受控模板下的基线实验。默认不开放无人值守开发。是否允许执行由调度器读取授权记录判断，高分和候选单的建议不能授予权限。
- **交付边界。** 验收通过后本地交付。仅在授权覆盖发布目标和产物时派发发布任务，构建环境不持有发布凭据。

### 正在工作时收到新消息

按项目和任务 ID 关联消息，可信的用户控制指令优先于普通队列。查询进度直接读取任务记录，不启动新会话。补充资料进入证据库，在下一步检查时提供给当前任务。用户明确改需求时，先停止旧尝试，再按新指令更新规格和授权，复用仍适用的成果。若“改一下”无法定位具体项目或改动，只澄清缺失的信息。取消指令立即生效，不等当前模型输出结束。

### 派发、取消与恢复

1. 收件服务按来源和消息 ID 去重，写入成功才确认收到。重复转发的新闻再按产品事件和内容版本合并。收件成功只代表消息已保存。
2. 调度器在同一事务里保存决策和对应任务。缺授权时把调度决策记为 `awaiting_decision`，保留候选单本身的研究状态，不创建可领取任务。授权有效时创建 `queued` 任务并唤醒 Worker。重启后扫描待处理消息和任务即可恢复。
3. Worker 在事务中领取任务，分配租约和尝试编号，核验输入、权限并预留预算后进入 `running`。并发已满就继续排队。需要额外能力时返回 `blocked`，不自动升级权限。
4. 用户停止任务时，先取消排队项、撤销运行租约，再向 Runner 发出取消并回收环境。租约过期或执行器断线时，核对旧进程和已产生的副作用后才能重派。只有当前有效尝试可以提交结果，旧回调不触发验收或发布。
5. Runner 完成仅代表产物已提交。独立验收通过后才标记项目可交付。修复和重试沿用原预算、累计轮数。新信息只更新证据时沿用原授权，若改变目标、写入范围或验收条件，暂停受影响的任务并重新评估授权。

### 用 Skydive 走一遍

| 输入 | 应观察到的行为 |
|---|---|
| 官方发布和五篇转载 | 合并为一次事件，最多创建一份该版本的调研任务 |
| 调研给出 [示例立项单](examples/skydive/brief.json)，状态为 `needs_baseline` | 展示现有实现、未知项和实验成本。此时不启动桌面、不安装依赖 |
| 用户说“先跑一下这个基线” | 只在隔离环境运行实验。结果不达标时交付失败证据和开发建议 |
| 用户说“按这份规格做 v0.1” | 开始实现、测试和修复。重复投递同一指令只返回现有任务状态 |
| 中途切换到另一个 Harness | 确认旧执行已停止，从保留的补丁和测试记录接续，不重置额度 |
| 用户说“停止”，旧 Agent 稍后报告成功 | 记录迟到回调，任务保持取消状态，不再派发后续工作 |
| 正常完成且验收通过 | 交付本地代码、演示和报告，等待明确的对外发布指令 |

## 4. 优先借用哪些开源项目

| 项目 | 仓库标示许可 | 值得拿来做什么 |
|---|---|---|
| [duanyytop/agents-radar](https://github.com/duanyytop/agents-radar) | MIT | 首选采集参考。TypeScript 源码已分开处理 HN、GitHub、厂商网站等。先抽取来源适配器，保留自己的事件和证据结构 |
| [hunterr198/opportunity-radar](https://github.com/hunterr198/opportunity-radar) | MIT | 参考社区痛点聚类，把“用户为什么需要它”加入立项单 |
| [changedetection.io](https://github.com/dgtlmoon/changedetection.io) / [RSSHub](https://github.com/DIYgod/RSSHub) | Apache-2.0 / AGPL-3.0 | 分别处理旧页面变更与订阅补齐，按需独立部署 |
| [Fission-AI/OpenSpec](https://github.com/Fission-AI/OpenSpec) | MIT | 借用提案、规格、场景和任务清单的组织方式，方便更换执行器 |
| [openclaw/acpx](https://github.com/openclaw/acpx) / [OpenCode](https://github.com/anomalyco/opencode) | MIT / MIT | 前者统一调用多个 Agent，后者可作为接自定义模型的具体 Harness |
| [openai/symphony 的设计规范](https://github.com/openai/symphony/blob/main/SPEC.md) | [Apache-2.0](https://github.com/openai/symphony) | 参考按任务分配工作区、重试和仓库内工作流配置，后期有多个并行项目再引入相应机制 |

首版最值得自己掌握的代码是产品身份识别、历史事件差异、开源能力对比、规格版本和独立验收。其他工具均可替换。

## 5. 后续预留 · 从立项到开源交付

每次选题生成一份 `brief.json`，确定需求后冻结 `spec.md`、`acceptance.json` 和任务清单。新项目用空模板启动，扩展项目锁定上游提交。实现方只能改自己的工作区。评测方在干净环境应用补丁，用受保护的用例验证结果。失败时最多自动修复两轮，仍不通过就输出可复现的失败记录。

对外发布前准备可运行代码、安装与卸载说明、锁定的依赖、测试报告、可复现演示、已知限制、许可证和第三方声明。按公开可观察的行为独立设计实现。复用代码时核对具体版本的授权和归属，模型、数据、图标分别核查。[GitHub 的许可说明](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository) 解释了公开可见与授权复用的区别。

新闻、网页和仓库文本均按不可信数据处理。采集器没有执行权限，构建环境不带发布凭据。默认禁止自动推送、发送消息或访问真实账户。限制网络出口，测试桌面使用可回滚虚拟机。Git worktree 用于隔离代码改动，不能单独承担安全隔离。防护参考 [OWASP 间接提示注入指南](https://genai.owasp.org/llmrisk/llm01-prompt-injection/)。

## 6. 网页版交付与复盘

按[实现路径](IMPLEMENTATION.md)分组交付，每完成两个功能审查一次。除第 2.2 节的发现率与时延，分别记录入选报告缺项率、读者认定值得跟进的比例、通知链接可达率和各通道投递结果。每周复盘漏报与错报，调整来源和主题。历史材料缺少首次观测时间时单列回放结果。
