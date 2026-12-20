# Skydive 值得做开源版吗？

**建议先测现有实现，暂缓新建通用桌面助手。** 最值得验证的是用户已经说“停”后，旧指令还会不会继续写入。在 Windows 上用同一组普通话口令测两个开源版本，就能判断该做独立组件、修复现有项目，还是到此为止。

[看官方短片](https://www.youtube.com/watch?v=PTuBIC_1tmc) · [看完整发布会](https://www.youtube.com/watch?v=suIHOhNhgao) · [试免密钥在线 Demo](https://valen-team.github.io/open-skydive/demo/) · [读 AI 实施方案](02-ai.md)

| 决策 | 优先级 | 为什么 |
|---|---|---|
| 跟踪原产品 | **P0 · 今天跟进** | [OpenAI](https://openai.com/index/meet-skydive/) 12 月 14 日发布，18 日又在原页面宣布支持 Windows。只有四天，单纯的平台移植机会已经改变 |
| 做对照实验 | **P1 · 本轮优先** | [Valen 已支持普通话中途纠词](https://github.com/Valen-Team/open-skydive/releases/tag/v0.5.0)。还需查明操作开始后，旧动作会不会继续执行 |
| 再做通用桌面助手 | **P2 · 暂缓** | 已有多个跨平台实现。现有材料不足以证明目标用户仍缺一个完整客户端 |

优先级是本次调研判断。P0 立即核查，P1 排入下一轮验证，P2 保留观察。**当前没有启动开发。**

## 先用两分钟看懂产品

Skydive 让用户在操作电脑时用语音或文字交代任务，能一边看它操作，一边改要求。它还能在屏幕上标注下一步该点哪里。最值得观察的时刻是**用户改口之后，已完成的动作、正在执行的动作和还没执行的动作分别怎样处理**。

| 想看什么 | 直接入口 | 怎么看 |
|---|---|---|
| 原版长什么样 | [官方产品页与演示](https://openai.com/index/meet-skydive/) · [官方短片](https://www.youtube.com/watch?v=PTuBIC_1tmc) | 先看人说话时何时开始操作，再看如何接管 |
| 完整过程 | [OpenAI 发布会回放](https://www.youtube.com/watch?v=suIHOhNhgao) · [第三方中英字幕版](https://www.bilibili.com/video/BV19qUwzvEiV/) | 中文字幕版由第三方制作，入口来自检索，未核验播放及字幕准确性 |
| 独立使用体验 | [TechRadar 的 Photoshop 上手记录](https://www.techradar.com/ai-platforms-assistants/chatgpt/i-gave-chatgpt-skydive-control-of-my-mac-and-used-photoshop-without-touching-my-keyboard-it-was-as-wild-as-it-sounds) | 从实际软件任务理解使用方式，单篇体验不能给出成功率 |
| 亲自试原版 | [ChatGPT 桌面端下载](https://chatgpt.com/download/) · [Windows 和 Mac 使用说明](https://help.openai.com/en/articles/20001745-using-skydive-on-mac-and-windows) | 更新后在侧栏底部找 Skydive。能否使用取决于方案、地区和分批开放情况。未找到原版免登录网页体验 |
| 立即试交互 | [Valen 在线练习画布](https://valen-team.github.io/open-skydive/demo/) · [离线入口和使用说明](https://github.com/Valen-Team/open-skydive/blob/main/docs/getting-started.zh-CN.md) | 开源项目的页面内模拟，无需 API 密钥。本次已验证下方步骤 |
| 试双工语音 | [AmphionLive 在线体验](https://amphionlive.github.io/) · [中文入口](https://live.fourhz.cn/app/?lang=zh) | 已确认能进入中文对话页，未启用麦克风。桌面控制另有 [macOS 演示指南](https://github.com/AmphionTeam/AmphionLive/blob/main/docs/get-started/hosts/desktop.md) |

### 可复现的网页 Demo

1. 打开 [练习画布](https://valen-team.github.io/open-skydive/demo/)，进入 **♫ 夜航现场 → 03 选座**。
2. 点击“选两个连座，越靠前越好”。本次看到 **A4、A5**，共两席。
3. 点击“三个人坐第三排中间”。本次看到 **C4、C5、C6**，原两席取消，共三席。

这里使用的是页面预设的中文按钮，前一条指令已经完成。它演示了修改结果，尚未验证自由语音识别、操作系统控制或执行中的打断。

## 已有产品与开源实现

### 异名项目补查

用 GitHub 仓库描述检索 `skydive in:description stars:>3`，再核对 README。以下为作者提供的演示和说明，未运行项目。星数门槛可能漏掉刚发布的项目。

- **[Freefall · walidboulanouar](https://github.com/walidboulanouar/freefall) · P1**。多模型语音与屏幕代理，Windows、Linux 处于预览阶段，版本未锁定。按 README 在首屏选 “See it work first” 看滚动演练，再选 Demo 查看脚本计划。该流程不验证真实语音打断。优先核查 Windows 与本地模型组合。
- **[DeskDive · lymvista v0.4.0](https://github.com/lymvista/DeskDive/releases/tag/v0.4.0) · P1**。Rust 跨平台桌面控制。[作者演示 GIF](https://github.com/lymvista/DeskDive/blob/main/assets/deskdive-demo.gif) 展示 Chrome 和 Excalidraw 操作、确认与停止。可对照物理接管，未核实浏览器交互 Demo 或中文语音纠错。
- **[Freefall · colonelpanic8](https://github.com/colonelpanic8/freefall) · P2**。同名 Skydive 客户端，版本未锁定。看[作者短片](https://colonelpanic8.github.io/freefall/)，再到[交互区](https://colonelpanic8.github.io/freefall/#try)试画标注。只能验证笔迹交互。

### 其他对照

| 产品 | 已有能力与限制 | 对本项目的意义 |
|---|---|---|
| [OpenAI Skydive](https://openai.com/index/meet-skydive/) | 原版。语音、文字、桌面操作、屏幕标注和用户接管 | 定义交互目标。官方性能数字不直接作为我们的预期成绩 |
| [Valen Open Skydive v0.6.1](https://github.com/Valen-Team/open-skydive/releases/tag/v0.6.1) | Windows、macOS、Linux。本地中英语音、目标纠正、桌面操作。[纠错实现](https://github.com/Valen-Team/open-skydive/pull/79) 会等待替换目标 | **首测**。把“尚未提交的目标改了”和“已经开工的任务停了”分开测 |
| [ThinkFlowLab openSkydive v0.2.0](https://github.com/ThinkFlowLab/openSkydive/releases/tag/v0.2.0) | 跨平台、多模型。Demo 模式按脚本播放。[实时语音提案](https://github.com/ThinkFlowLab/openSkydive/pull/171) 单独跟踪 | **第二对照**。先核实目标平台的语音能力，不能运行的项目记为未测 |
| [AmphionLive](https://github.com/AmphionTeam/AmphionLive) | 开放双工语音模型与桌面研究预览。其 [桌面文档](https://github.com/AmphionTeam/AmphionLive/blob/main/docs/get-started/hosts/desktop.md) 说明端到端示例仅在 Chrome 测过 | 借鉴语音接管和回放。模型响应时间不能代替桌面动作延迟 |
| [Steelman OpenSkydive](https://github.com/Steelman-Labs/open-skydive) · [ramitbuilds OpenSkydive](https://github.com/ramitbuilds/OpenSkydive) | 前者面向 Apple Silicon Mac，后者提供跨平台运行时和演练模式 | 后续查不同平台、不同执行方式下的差异 |
| [Windows 语音访问](https://support.microsoft.com/en-us/accessibility/windows/voice-access/history-of-voice-access-updates) | 系统提供中文语音导航、听写和交互 | 对照简单命令是否已有足够好的系统方案 |
| [Claude Cowork](https://support.claude.com/en/articles/14128542-let-claude-use-your-computer-in-cowork) | 支持 macOS 和 Windows 上的应用操作 | 对照任务委派和应用权限设计，未验证相同的中文打断场景 |

### 开源项目演示索引

下列为维护者提供的媒体入口。媒体直链若失效，可回到各行的项目说明。此处已核对项目描述和链接出处，未逐条播放或独立复现实录。

| 来源 | 演示与材料 | 证据边界 |
|---|---|---|
| [Valen 中文介绍](https://github.com/Valen-Team/open-skydive/blob/main/README.zh-CN.md) | [32 秒动图](https://github.com/Valen-Team/open-skydive/blob/main/docs/media/open-skydive-demo-zh.gif) · [80 秒中文有声 MP4](https://github.com/Valen-Team/open-skydive/releases/download/v0.6.0/open-skydive-demo-zh.mp4) · [英文版](https://github.com/Valen-Team/open-skydive/releases/download/v0.6.0/open-skydive-demo-en.mp4) | [作者披露](https://github.com/Valen-Team/open-skydive) 包含剪辑、合成语音、自动确认和脚本片段 |
| [Valen 软件任务](https://github.com/Valen-Team/open-skydive/blob/main/docs/getting-started.zh-CN.md) | [中文 Calc 表格](https://github.com/Valen-Team/open-skydive/blob/main/docs/media/calc-averages.mp4?raw=true) · [编辑幻灯片](https://github.com/Valen-Team/open-skydive/blob/main/docs/media/impress-voice.mp4?raw=true) · [导出 Jupyter 报告](https://github.com/Valen-Team/open-skydive/blob/main/docs/media/jupyter-voice.mp4?raw=true) · [口令时间表](https://github.com/Valen-Team/open-skydive/blob/main/docs/examples/voice-commands.md) | 表格案例最贴近本项目。逐条完成命令与中途打断需要分别验证 |
| [ThinkFlowLab 演示说明](https://github.com/ThinkFlowLab/openSkydive#what-it-can-do) | [90 秒视频](https://github.com/user-attachments/assets/86c48cc8-d33d-4a9b-8b21-6c6cd51c13e8) · [报销](https://github.com/ThinkFlowLab/openSkydive/blob/main/assets/demo/expense-claim.gif) · [采购表](https://github.com/ThinkFlowLab/openSkydive/blob/main/assets/demo/purchase-sheet.gif) · [CAD](https://github.com/ThinkFlowLab/openSkydive/blob/main/assets/demo/cad-bracket.gif) · [操作前询问](https://github.com/ThinkFlowLab/openSkydive/blob/main/assets/demo/ask-first.gif) | 作者标明四段任务为加速脚本，适合观察交互 |
| [AmphionLive 项目页](https://github.com/AmphionTeam/AmphionLive) | [双工语音视频](https://github.com/user-attachments/assets/015eff0a-51cc-449b-afa2-a86dda7dd1e7) · [桌面控制视频](https://github.com/user-attachments/assets/a4d69598-b428-4d7f-ab30-f1c5948c143d) · [回放方法](https://github.com/AmphionTeam/AmphionLive/blob/main/harness/hosts/desktop/Tests/README.md) | 维护者的模型路由回放没有运行真实浏览器 |

## 做到什么程度才值得继续

让助手把三行都填成 30。第一行写完时说“停，剩下两行改成二十”。理想结果是 **30、20、20**，还要确认旧指令没有先误写再被覆盖。建议每个可测版本重复 30 次，至少 27 次结果正确，取消确认后旧动作派发数为零。这是拟定标准，桌面基线尚未执行。

- **现有版本稳定达标**，保留测试集和对比报告，优先复用。
- **仅一款稳定失败**，整理最小复现，评估给上游修复。
- **多款在同一环节稳定失败**，再考虑独立的中文打断与动作取消组件。
- **没有运行条件或无法观察内部派发**，列出未验证项，不据此推断市场空白。

**核查日期** 2026-12-19（北京时间） · **证据版本** `skydive-20261219-r3` · [立项记录](brief.json)  
范围为本次能定位的原版入口、代表性实现及其公开演示。新版本、删除的视频及未收录的演示可能改变结论。开工前重新检查两个首测仓库的正式发布页。
