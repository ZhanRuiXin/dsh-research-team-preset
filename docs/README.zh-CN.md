# Research Team Mode

[![powered by dsh](https://img.shields.io/badge/powered_by-dsh-4D6BFE?style=flat-square&logo=deepseek&logoColor=white)](https://github.com/deepseek-ai/deepseek-harness) [![DSH 0.4.x](https://img.shields.io/badge/DSH-0.4.x-4D6BFE?style=flat-square)](https://github.com/deepseek-ai/deepseek-harness) [![license MIT](https://img.shields.io/badge/license-MIT-green?style=flat-square)](../LICENSE)

**一个 DSH agent preset，把一次会话变成一个小型、协同工作的研究团队。**

**版本 0.6.3** · **更新 2026-12-30**

<p align="center"><a href="../README.md">English</a> · <strong>简体中文</strong> · <a href="README.zh-TW.md">繁體中文</a> · <a href="README.ja.md">日本語</a> · <a href="README.ko.md">한국어</a> · <a href="README.de.md">Deutsch</a> · <a href="README.fr.md">Français</a> · <a href="README.es.md">Español</a> · <a href="README.pt-BR.md">Português (Brasil)</a> · <a href="README.ru.md">Русский</a> · <a href="README.ar.md">العربية</a> · <a href="README.hi.md">हिन्दी</a></p>

---

## 概述

Research Team Mode 是一个 DSH agent preset，用于以团队而非单个聊天的方式运行端到端研究。Lead 负责规划工作、维护工作日志记录（`.research/worklog/` 下的 JSON 存储，每项工作一个条目，无论是有用户关卡的交付物还是内部步骤）、分派工作、整合结果并与用户沟通。八名默认专家分别覆盖顾问评估、文献与证据、数据获取、实验设计、代码、运行、独立复核和论文写作。

该模式面向持续数天或数周、需要可追溯证据、并能从清晰角色边界中获益的研究工作。它不是一次性问答模式：Lead 只创建任务真正需要的角色。

本 preset 为整个团队提供一份共享内核。`prompt/core.md` 保存共享的工作纪律，由 `plugin/prompt.js` 挂载；同一行还会从 `prompt/roles/` 追加每个 agent 自己角色的说明，因此 Lead 拿到的是 Lead 的说明，队友拿到的是 `spawn_teammate_with_model` 记录的那一份。这些说明仍可通过 `plugin/roles.js` 以 `research-role-<role>` skill 的形式手动重载。每名成员运行同一个 preset、共享同一段可缓存的公共前缀，同时只携带自己需要的规则。

**Research Mode（`research-lite`）。** 同一个插件包还声明了一个独立开展端到端研究的预设。主 agent 保留「科研」标签页、worklog、证据、设计、架构卡、实验准入与文献工具，直接覆盖文献调研、数据获取、设计、实现、实验、复核与论文产出，并可按需为有边界的任务启动临时子代理。新建会话时选择「Research Mode」。

## 一览

| | |
| --- | --- |
| **默认角色** | 8 个：advisor、designer、researcher、data、builder、runner、reviewer、writer |
| **工作流** | 关卡制：每项工作都是工作项；JSON 账本是唯一状态，另有只追加的英文进度日志；建项、认领、执行、报告、复核、用户验收 |
| **完成** | 有用户关卡的交付物停在 `in_review`，只有用户能把它关闭；内部步骤由负责人自行关闭 |
| **模型路由** | 通过「插件」页的设置表单，按角色配置 provider、model 和推理强度 |
| **Git** | 实质性工作开始时由 agent 初始化；破坏性改动走分支；验收通过后才合并 |
| **工作日志** | `.research/worklog/` 下的 JSON 存储，加上只追加的 `PROGRESS.md`；不生成 Markdown 视图；恢复时先读 `research_state`；每轮开始还会注入一条简短提醒：未完成的工作项、未结束的架构卡和未结束的实验 |
| **连续性** | 每个项目在根目录只有一份存储；恢复的会话调用 `research_state`，只读它需要的那一个条目；存储与 git 跨会话承载状态 |
| **运行时** | PTC（`run_code` + 生成的 SDK），每名成员一层 subagent |

## 适用对象

- 同时包含文献调研、实现、实验和论文产出的研究项目。
- 需要把主张追溯到来源、运行记录或日志的证据链的团队。
- 希望有独立顾问和独立 reviewer，而不是只有一个通用 agent 的用户。
- 最终验收决定应由用户而非 agent 做出的工作。

**不适用：** 快速事实性问题、单文件修改，或一次性回答就足够的任务。该模式会要求 Lead 直接回答简单问题，只在实质性研究时调动团队。

## Lead 如何与你沟通

Lead 的回复是科学性沟通，而不是状态播报：先给结论或结果，再给支撑它的证据（run id、数据集、指标及其不确定度与样本量、来源），然后说明哪里仍不确定，最后是需要你决定的事项。每句话都标明其性质——已观察到的事实、推断、假设或尚未解决的问题——方法要讲到你能跟上并持续学习为止。

内部机制留在内部。agent 之间的交接、重试、工具报错、工作日志记账，以及团队在工作中得到的经验，除非会改变某个结果的解读或阻碍决策，否则不转发给你。成员报告会被转述为“主张—证据—边界”，而不是原样粘贴。

分工是明确的：你确定科学方向并判断证据，团队承担检索、实现、实验和验证的工作量。

你的问题就是这一轮的契约。你要的是综述、可拓展方向或一个决定，回答就先交付这些；研究计划、门槛或终止条件只是补充，不能替代。回复按你的问题逐条作答，每条给出证据和完整细节所在文件；暂时答不了的，直说还缺什么。

长回合不等于沉默。团队连续工作超过约十分钟，Lead 先给一条简短的中间答复，说明已经定了什么、还在收集什么、下一条答复何时来，让你能在算力花完之前改变方向。

前人的否定性结果约束的是产生它的方法、数据和预算，不是这个想法本身。关闭一个方向之前，要先把想法的最强版本写出来并证明它仍然失败；每一句“无法主张”都要配上一句“在什么条件下可以主张”以及需要什么证据。

## 运行要求

Research Team Mode 是一个 **profile 级 DSH bundle**。它不会安装或启用自己所依赖的 profile bundle：DSH 的包安装器只处理 npm 依赖，不处理功能 bundle。请先在同一 profile 中启用这些依赖。

| 能力 | 提供方 | 说明 |
| --- | --- | --- |
| DSH | [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) `0.4.x` | 基于 `0.4.1-alpha.1` 开发；其他版本可能可用，但不保证 |
| Agent Teams | [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) | 在子智能体树内共享任务 DAG 与变更等待；队友是可继续的子智能体，本预设把工作记录在自己的工作日志里。Research Team Mode的会话（较早的工作区也包括在内）会启用团队协作，因此「智能体团队协作」开关不必手工设置；Research Mode不启用它，也不需要此 bundle。 |
| PTC 运行时 | [`@deepseek-ai/dsh-tool-registry-ptc`](https://github.com/deepseek-ai/deepseek-harness) 和 [`@deepseek-ai/dsh-ptc-runtime-node`](https://github.com/deepseek-ai/deepseek-harness) | DSH 基础组件的一部分；用于启用 `run_code` |
| Agent Mode 对等能力 | [`@deepseek-ai/dsh-tool-cua`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-cordis`](https://github.com/deepseek-ai/deepseek-harness), [`@deepseek-ai/dsh-tool-document`](https://github.com/deepseek-ai/deepseek-harness) | Research Mode 与 Research Team Mode 都挂载官方 Agent Mode 工具：`cua`（在 PTC 中为 `tools.cua`）、`cordis_inspect`、Office 工具 `document_render`、`document_convert` 和 `document_recalculate`、通过 `skill-filesystem` 提供的内置 DSH 技能目录，以及子代理的模型发现。CUA 需要宿主原生的 Computer Use 能力；缺少该能力时，官方行会撤下工具及其技能。在 DSH 0.4.1 中，Agent Mode 是唯一可见的原生模式，Research Mode 与 Research Team Mode 仍是独立的 bundle preset。 |

**可选联动插件。** 这些是他人开发的插件。本 preset 不依赖它们，也不会安装它们；安装只为与团队联动：

- **Zotero**（`dsh-zotero`）——提供共享文献库工具（`zotero_*`）与 paper-fetch 导入路径。没有它时，文献工作改用 Semantic Scholar、arXiv 与网络检索，证据表仍记录 claim、来源与位置。
- **Mnemon**（`dsh-mnemon`）——提供跨会话的持久笔记（`mnemon_*`）。没有它时，由 worklog 与 `CHANGELOG.md` 承担连续性。

如果缺少某个依赖，该模式仍可部分加载，但团队工具或设置页将不可用。插件管理器不会提示这些 bundle，也不会自动链接它们。

## 安装

本 preset 以 DSH bundle 形式发布，npm 包名为 `dsh-research-team-preset`。

### 从 DSH 插件页面安装

1. **在目标 profile 中启用所需的 bundle**：Agent Teams [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness)。上面的可选联动插件可以现在加，也可以稍后再加。
2. 打开 **设置 → 插件**，点击 **添加**。
3. 粘贴安装源：npm 包用 `dsh-research-team-preset@0.6.3`；固定源码用 `github:ZhanRuiXin/dsh-research-team-preset#v0.6.3`；本地 checkout 用 `link:/absolute/path/to/dsh-research-team-preset`。
4. **重启 DSH。** preset 行与 bundle 的客户端部分在启动时加载。
5. **确认 bundle 在同一 profile 中已启用**，然后**新建会话**，在模式选择器中选择 **Research Mode** 或 **Research Team Mode**。

### 从命令行安装

```text
dsh plugin add dsh-research-team-preset@0.6.3
```

若要固定源码而不是从 registry 安装：

```text
dsh plugin add github:ZhanRuiXin/dsh-research-team-preset#v0.6.3
```

> 该模式是 profile 级 bundle：在一个 profile 中安装不会在另一个 profile 中启用。每个 profile 都要重复安装与前置步骤。

## 首次运行

在开始实际工作前，让 Lead 检查环境和工作日志：

```text
list_agents                    # create only the roles the task needs
research_project               # resolve the current project root
research_workspace_init        # seed .research/worklog/ JSON, no views
```

一个典型的第一项任务：

```text
User: "Survey the literature on X, implement the baseline, and draft the method section."
Lead: research_project -> research_worklog (gated item at a user gate, internal item otherwise) -> send_message
Members: research_worklog op=claim -> work -> op=gate with checklist evidence and base..head -> send_message
Reviewer: independent PASS/FAIL with evidence through research_worklog op=update
Lead: summarize -> a gated item goes to user acceptance (done, set by the user); internal steps close on their own
```

## 默认团队

| 角色 | 职责 |
| --- | --- |
| `advisor` | 独立评估研究方向、问题框定、核心主张、证据充分性与论文策略；Lead 要求时，也提出一组按优先级排序的创新点候选与创新框定。评审默认以建设性方式给意见：先说站得住的部分，再指出少数会威胁结果的问题，并为每个问题给出最小修补或一个具体替代方案，最后给出 proceed / revise / stop。仅提供建议，不是关卡 |
| `researcher` | 文献检索、获取、精读、证据提取，并维护「主张 → 来源 → 位置」证据表；优先检索共享 Zotero 文库，在缺少所需文献时导入附带 PDF 的正式版全文，按 DOI/标题去重，并与团队共享 `zotero://` 引用 |
| `data` | 外部数据集与模型权重的获取，含来源可得性与许可/访问状态跟踪、带续传与限速处理的下载工具、按发布方哈希做的完整性校验、解压、manifest 契约、一个经过校验的小样本与磁盘账本；不写训练代码，也不改评估协议 |
| `designer` | 拥有实验设计文档：问题与假设、协议与对照、基线、消融、指标与统计计划、算力预算，以及运行进行中的设计变更控制；不写生产代码，也不运行实验 |
| `builder` | 代码、配置、数据管线、测试和可复现的入口；不负责长时间训练 |
| `runner` | 启动并监控训练/评估；记录 run id、配置、随机种子、指标、日志、检查点和产物路径 |
| `reviewer` | 独立核验文献笔记、代码、结果和论文主张/引用；给出带阻断性证据的 PASS/FAIL |
| `writer` | LaTeX 论文草稿：正文、章节、表格、图注、引用和图表代码；不运行实验，也不修改代码/模型 |

Lead 负责目标澄清、任务拆解、工作日志管理、分派、整合、总结、最终产物组装和交付。每份角色说明都会点名该角色使用的工具，并标明哪些是只读的；researcher 的说明还把检索共享文库、登记阅读清单和采集证据设为默认动作，这些作为工作的一部分自然发生，而不必等 Lead 逐条交代。成员可以为一个限定范围的子任务使用一层 subagent，但不能创建 teammate。Lead 控制自己的工具调用量，能用一句面向用户的进展回复说清的事不再多跑一次常规调用，深入的工作交给负责它的成员。分工是默认设置：开工前先把每条工作流映射到对应角色，自己只保留整合与用户通道；一旦发现自己在做某个专项步骤，就交还给它的主人。只有「小且单一工作流」的任务是例外，工作量大的一律交给对应角色。Lead 不替成员认领工作项，而是用 `research_team_member op=reset` 把新阶段——或失活成员的工作项——连同自包含的工作日志交接给同角色的新成员，并在第一次进展里说明分工，让用户能在算力花出去之前改向。

**更换成员。** DSH 无法删除 teammate：teammate 是 Lead 的持久子会话，宿主会在该 Lead 会话的 subagent 目录中永久保留它的名字，宿主也没有任何工具或 API 能删除该目录行或释放名字。预设通过仅 Lead 可调用的 `research_team_member` 提供 DSH 支持的生命周期。每个角色最多只能有一个在用成员：Lead 为某个角色创建的第一个 teammate 获得别名 `builder-1`，之后创建的依次获得 `builder-2`、`builder-3`……；Lead 传入的是角色而不是自定义名称，并按返回的别名寻址该成员，工作日志的 owner 仍写角色名。`op=list` 列出在用与已归档成员。`op=archive` 中断成员、写入持久工作区归档使其不再执行回合，并从面板隐藏；`list_agents` 仍会把它显示为 inactive，名字继续保留。`op=restore` 取消归档并带回它先前的对话，但同角色另有在用成员时会拒绝。`op=reset` 用一个同角色的新成员替换旧成员：新成员在下一个别名下以空上下文启动，注入角色 brief 并应用角色路由，随后归档旧子会话。它适用于两种情况：成员已经失去其角色所需的上下文，或者一个阶段已经结束，而下一项任务与旧会话没有共同的事实基础（不继承旧假设的新设计、新的实验线、新的交付物或评审对象）。在阶段边界重置前，先确认工作日志里的工作项带有后继者所需的状态、证据和下一步；传入 `item` 并带上工作日志 id，使首个任务由该工作项生成；传入 `trigger`（`phase-boundary`、`context-pressure`、`session-recovery` 或 `other`）让归档行记录原因；任何额外约束放在 `prompt` 里（未提供 `item` 时必填）。按返回的别名寻址替换成员，其工作日志的 owner 仍写角色名。成员仍持有未落盘状态、未提交改动或尚未结束的运行时就不要再重置，也不要为了仍在进行的修订或复审循环、或只剩一两轮的收尾而重置；仅缓存失效不构成理由。替换成员先启动、旧成员后归档，因此启动失败时团队不变；若随后归档本身失败，结果带 warning，旧成员可以再次归档。只是暂停运行中的成员而不让它退役时，用 `interrupt_agent`。

![Lead 统筹团队工作](images/lead-flow-zh.png)

*Lead 负责统筹分派，八位专职成员各自把计划、运行、证据与草稿交回；由 Lead 整合推进。*

### 共享 Zotero 文库

共享文库也可以经由本预设的 `research_zotero` 工具直接访问 Zotero 本地 API：读取不需要密钥，首次写入会在 Zotero 中请求一次本地 API 密钥（用户可选择「始终允许」，密钥会保存在宿主的 credentials 存储中，若该 profile 未组装 credentials 服务则退回 `~/.dsh/research-team/zotero-key.json`，之后的写入和 DSH 重启都直接复用，不再重复询问，并发的首次写入会合并为一次授权请求），此后每次变更都会追加到 `.research/library-log.jsonl`。它覆盖条目的完整生命周期——带 limit/offset 与标签或集合范围的 `search`、`create`、`update`、标签与集合归属、子笔记（`note`、`noteUpdate`、`noteDelete`）——以及入库所需的操作：`attach` 走 Zotero 的三段式上传把论文 PDF 存进库，`export` 导出 BibTeX、BibLaTeX、RIS 或 CSL JSON，`annotations`、`fulltext`、`file` 读取 PDF 的批注、索引文本与路径，`fields` 列出条目类型的合法字段，集合的改名/移动/删除、保存的检索与回收站（`delete`/`restore`）补齐其余管理。标签和集合的修改按条目版本先读后并写，并发编辑会失败而不是被覆盖；删除类操作需要 `confirm: true`，且只会移入回收站。宿主的 `zotero_*` 写入工具仍保留逐次计划卡，需要逐条审核时用它们。

researcher 把用户的 Zotero 文库作为团队的共享文献源。它先检索现有的分类和条目，再检索公开网络；复用已附带的 PDF 和批注片段；只有在缺少某篇文献时，才导入正式版（version of record）全文，附带 PDF 并归档到项目分类中。导入默认走 `research_zotero`，因此团队只需授权一次本地 API 密钥，而不是每次写入都弹一张计划卡；宿主 `zotero_*` 写工具保留给用户要求逐条审核每次变更的场合。导入按 DOI 和标题去重，不改动用户的标签和分类，并把 `zotero://` 条目引用记录到证据表和该工作项的证据里，让每位团队成员读到同一篇论文，reviewer 也能抽查相同的页面。当全文受付费墙限制或只有元数据时，researcher 记录链接并把证据标记为仅元数据，而不是导入替代品。

### 顾问评审

顾问是科学上的共同思考者，而不是守门人。它先说明计划中哪些部分成立、为什么成立，然后按对结果的威胁程度排序，最多指出三个问题，每个问题都锚定到具体的步骤、主张或数字。每个问题都附带能让计划变得可接受的最小修补，或一个带有取舍说明的具体替代方案；只给否决不构成一次评审。它把“这个方案回答不了问题”与“这个方案可行，但更弱或更昂贵”区分开，说明计划在什么条件下可以接受，最后给出 proceed、revise（列出必须的修改）或 stop（并给出应改走的方向）。它按项目实际承诺的标准评判并说出该标准，而不是假定最苛刻的标准：一个对其既定目标成立的计划，不会因为更强的主张需要更多证据就算失败；目标本身不对时，单独作为范围决策交给你。判断所需的证据缺失时，它指出能定论的最便宜实验或来源。方案成立就明确背书，而不是制造疑虑；stop 一定附带替代方向。它仍然只是建议：由 Lead 决定，reviewer 仍是独立的 PASS/FAIL 关卡。

每次咨询都由 Lead 准备，而不是把对话直接转交。Lead 把用户的问题翻译成 advisor 必须回答的决策，并附上涉及的论断或方案、当前证据及其范围、摆在桌面上的选项、约束，以及用户需要从这个回答里得到什么；含糊或过载的问题先被收窄，用户的原始消息和团队内部经过不会一并转过去。每个决策点只咨询一次，不用来确认 Lead 已有证据能自己辩护的结论，也不让 advisor 替 Lead 总结它自己的工作；advisor 的回复以科学结论的形式回到用户面前，说明它带来什么改变、还留下什么决定，而不是转发原文。

任务需要一个创新点时，Lead 另发一份 idea brief，写明 gap、证据及其范围、约束和预算。advisor 回答一组数量不多、按优先级排序且彼此不同的可检验 idea；每个 idea 要给出相对最近先行工作的新意、能将其证伪的最小实验、主要 confound 或风险，以及粗略成本。Lead 选定一个后用 `research_decision` 记录；正式协议仍由 designer 拥有，评审仍使用 proceed / revise / stop 格式。

## 设计归属

Lead 不撰写实验设计。对于以设计为主的工作，designer 在项目工作区中拥有一份设计文档（`docs/design/<name>.md` 或项目已有的设计位置）：问题与假设、协议与对照、基线、消融、指标与统计计划、算力预算，以及在运行进行中做出的设计变更日志。

builder 实现该设计，runner 执行该设计，reviewer 在提案关卡检查该设计能否回答所提出的问题，并在结果关卡检查执行是否与设计一致。advisor 在提案关卡给出独立的科学判断。Lead 确认设计文档存在，且 researcher 和 data 的输入已就位，然后接纳或退回该步骤。对于以实现为主的工作，由 builder 起草设计，advisor 审阅一次。

在最终关卡或高风险关卡，reviewer 可以启动一个干净上下文、不写文件、一次性的限定范围 subagent，作为独立的第二遍复核。该 subagent 会收到一份自包含的 review packet，且不得写文件、运行实验或再委派；它的 PASS/FAIL 只是建议，最终 verdict 仍由 reviewer 记录。它不是 teammate，不会出现在团队面板；当 `subagent` 或委派深度不可用时，reviewer 回退到自己的复核。

## 写入范围

每个角色只在自己的写入范围内写文件：advisor 和 reviewer 不写任何文件；researcher 拥有 `literature/`、`notes/` 和 `.research/docs/`；data 拥有 `data/`、`manifests/`、`scripts/` 下的下载脚本、`reports/` 和 `docs/reports/`；designer 拥有 `docs/design/`、`.research/designs/` 和 `.research/architecture/`；builder 拥有 `src/`、`configs/` 和 `tests/`；runner 拥有 `runs/`、`logs/` 和 `checkpoints/`；writer 拥有 `docs/paper/` 和 `docs/figures/`（旧项目的 `paper/`、`figures/` 仍接受）；Lead 没有文件和命令工具，自己的集成工作通过工作日志记录。读取、检索，以及架构卡上的批注备注，对所有人开放。`docs/` 只放给用户看的交付物；内部状态放在 `.research/` 下。

写入范围是契约而不是偏好：属于其他角色的改动要报告给该所有者，而不是由错误的成员直接写。advisor 以只读方式启动，因为它只做推理；其他所有角色（reviewer 也包括）继承 Lead 的 sandbox 权限，并保留 Lead 被收回的文件和命令工具，因为具体工作由他们完成。复核仍然什么都不改：reviewer 的写入范围是空的，它只报告需要改什么，而不去改，并说明自己执行了什么、这些命令写了什么。确实需要越界写入的队友，必须在开工前拿到 Lead 的明确豁免，并记录在工作项上。

工作项进入 `in_review` 之前，由负责人或 Lead 用角色名加上改动路径（或 base 与 head 提交）运行 `research_scope_check`。越界要么把改动移交给所属角色，要么记录 Lead 批准的豁免，绝不在工作项进行中放宽范围。项目可以在 `AGENTS.md` 或工作项上收窄或扩展某个范围，该步骤以工作项为准，后续会话读到同一条规则。

## 实验准入

算力花在决策上，而不是花在忙碌上。超出简单冒烟测试的任何运行，在开始前都要在设计文档或工作日志里写下：这次运行要结算的问题、假设、预期结果以及算作支持所需的效应量、能推翻它的结果、停止条件、必须超过的基线、最便宜的试点，以及预算。没有这份记录的运行不予准入，而且这条规则必须能够给出“停止”这个结果。

团队先跑试点：用仍可能证伪假设的最小配置，对照预注册阈值判断结果，然后才明确决定是否放大。若试点没有达到阈值，这条线就停止，记录并上报负结果，不得增加种子或变体去把差距平均掉。一次只改一个变量，运行中改动协议要记录原因；一次运行同时受预算、同一失败重复两次，以及指标停止变化这三条边界约束。

由 Lead 准入运行，runner 在缺少预检记录时拒绝启动，reviewer 在结果关卡核对执行是否与预注册规则一致，以及停止决定是被遵守而不是被推翻。

## 会话连续性

会话只是一次对话，不是项目本身：工作日志与 git 承载工作，而聊天、团队和后台任务都不会跨会话存活。在一个已有工作日志的项目里做第一件实质性动作之前，agent 要调用 `research_state`，先读它即将接手的那一个条目，再规划或消耗算力。

工作日志放在 `research_project` 返回的项目根目录下，而不是会话子目录里，因此该项目上的每个会话共享同一份存储。`.research/` 存储、git 和记忆是持久的；`.research/worklog/PROGRESS.md` 是只追加的叙述记录，而队友会话和后台任务只存在于当前会话。后续会话必须知道的事情，要在会话结束前通过工具记录下来。

比一轮更长命的运行或长任务，要把任务或终端句柄、主机、开始时间、预计完成时间和决策规则留在该工作项的 `next` 与 `evidence` 字段里。恢复时 agent 先确认存活；已失去句柄的运行会先核对产物，再作为“采用、重启或停止”交给用户决定，绝不悄悄重跑一遍。由已不存在的会话持有的工作项，报告给用户重新打开，绝不接管。

## 研究侧栏

<img src="images/panel-zh.png" alt="研究面板，示意数据" width="100%">

*研究侧栏（中性演示数据）：九位成员、按类别分组的架构卡片、含已完成项的工作项、三条示例实验和三条合成文献条目。*

预设会在右侧边栏新增一个「研究面板」标签页。它回答团队现在在做什么、卡在哪里、下一步是什么：来自计划的目标，来自 JSON 存储的活动工作项（已完成项收在「已完成」开关之后），带生命周期与审批状态的实验（已结束的同样收在「已完成」开关之后，且只有 `runs/` 下带 `manifest.json` 的目录才算一次实验），按项目自定义分组展示的架构卡片（每个分组是一张带边框的卡片，组名固定在左侧单元格，标签在右侧换行），以及当前在用的团队。单击工作项或实验即可展开该行：工作项展开完整标题、下一步、阻塞原因、证据与清单；实验展开它要结算的问题、假设、决策规则、原因与时间。再点一次收起。用 `parent` 指明自己所服务的有用户关卡的工作项的内部步骤，会嵌套在该工作项内，展开父项时才出现；进行中的有用户关卡的工作项默认展开。嵌套步骤的行为与顶层行一致——单击展开或收起，可以同时展开多行——并按大概的执行顺序排列：进行中在最前，然后是待办、阻塞、待复核，已完成的排最后，同一组内按最早时间戳在前。「工作项」标题栏还有一个「阻塞项决策方式」下拉框：「人工决策」把新的阻塞留给你，「智能决策」把它们交给 advisor，由 advisor 用 `research_decision` 记录答复，工作项随即走到商定的下一步而不是停在阻塞。「文献」区渲染团队用 `research_literature` 维护的项目阅读清单：由 agent 定义的分类（相关工作、方法、模型、数据集等），每个 Zotero 条目 key 一张卡片并显示论文标题，展开后是 markdown 笔记，带 `\cite{key}`、插入会话输入框和在 Zotero 中打开三个动作。架构、工作项、实验、文献与团队五个区块都可以从标题处整体收起（展开时是向下的折角，收起时向右），收起状态记在这台机器上，并在各自更高的卡片内滚动，列表滚到首行或末行后，滚轮继续滚动整个面板。每个文献分类各自折叠，默认收起，展开的集合同样记在这台机器上；工作项与实验行右侧的 @ 按钮可以把一段简短引用插入会话输入框。 新增的「最近动态」区把进展、决策、证据和工作项状态变更按最新在前合并，并在「文献」旁边形成底部双栏；两块都展开时并排，任一收起时另一块回到整行，两块仍可分别折叠。

架构卡片是以 JSON 形式存放在 `.research/architecture/` 下的节点-连线图，一张卡片一个文件。agent 通过 `research_architecture` 工具读取和更新它们，因此图会与设计保持同步，而不是散落在幻灯片里。图为 agent 而排版：保存时会测量每个标签并用 dagre 摆放方框，优先从左到右的流向，只有在侧栏中从上到下明显更易读时才回退到纵向，因此没有任何元素是手工定位的。在这个排版出现之前保存的卡片，面板读取时也按同样方式重新布局。由于 agent 看不到渲染后的画面，`op=check` 用数值方式审计结果——重叠或过近的方框、越出画布的方框、交叉的边，以及穿过方框的边——`op=arrange` 则重新布局一张靠编辑已无法挽救的卡片。卡片在面板内以 React Flow 交互画布渲染：每个节点都在标题上方显示一个带颜色的类型标签，然后是最多三行描述；边带有自己的标签；悬停节点时，它的类型和 id 会以两个带框标签显示在摘要上方；拖动或平移画布会关闭悬停卡，直到拖动结束；在节点上拖出选框即可选中它们，选中内容可以引用到会话里；任何值得保留的内容都作为备注存在卡片上，agent 回答前会先读它。工作项可以在 `architectures` 关联列表中点名架构卡片；展开工作项后会把它们显示为按钮，点击一个即展开架构区并打开该卡片。卡片和节点的描述都是摘要，最多 120 个字符；悬停卡显示完整摘要，更长的细节应写进备注。安装了 `dsh-better-sidebar` 时该标签页通过它注册，否则回退到原生右侧边栏。

面板作为独立模块放在 `panel/` 下，与设置页分开，因此可以单独启用或停用；它在每个会话的右侧栏中作为标签页出现。

团队区列出正在运行的团队的每一位在用成员，Lead 排在最前：名称、角色、模型，以及该成员是在运行、空闲、启动中还是失败，再加上它负责的工作项。它从 Lead 的 subagent 树读取实时团队，因此这是运行状态视图而不是日志；当较早的会话在 subagent 还没有名字时就创建了队友，面板会从会话的 `team/member` 记录里恢复它们的名字，而不是显示会话 id。它列出本 preset 自己的队友：标准角色名、`spawn_teammate_with_model` 启动时记录的成员，以及旧版花名册成员。已归档成员在这一区隐藏，`research_team_member op=list` 仍会连同原因和已记录的触发类型一起报告它们。其他插件在同一个 Lead 下创建的 subagent 不会显示。

描述方法的卡片由 designer 维护，描述实现的卡片由 builder 维护，分成哪些组由项目自己定义；advisor 在评审设计或实现决定前先读这些卡片，reviewer 在结果关卡核对它们。按住鼠标中键拖动可平移画布，从工具栏缩放，并在节点上拖出选框来选中它们以写批注。
实验区先列出所有未完成的运行——运行中、已批准待启动（显示在启动队列中）、等待批准和计划中——再列出全部历史记录（点击「已完成」即可展开，显示总数），并显示每次已进行或已用的时间。每次运行都遵循一个明确的生命周期（planned、awaiting approval、approved、running、completed、stopped、failed 或 rejected），由 agent 用 `research_experiment` 工具推进：register 写入决策规则、种子与预算；start 在用户批准或项目模式为自动之前拒绝启动；finish 记录 completed、stopped 或 failed 并附原因。区块标题带一个审批开关（需要审批 / 自动），等待批准的运行显示批准与拒绝按钮，按钮写入它的 manifest；条目变多后列表在自己的框内滚动。

## 工作日志与协作

工作日志就是记录本身。它的状态以 JSON 存放在 `.research/worklog/` 下：`plan.json`，以及每个工作项一个 `items/<id>.json`。写入通过工具完成——`research_worklog`（init、list、get、note、progress、update、claim、gate、plan）、`research_decision`、`research_evidence`、`research_design`，以及一次读取整个团队状态的 `research_state`。`.research/worklog/PROGRESS.md` 是 `op=note` 写入的只追加英文进度日志；JSON 才是正本，不存在可编辑的 PLAN/INDEX/卡片镜像。

每个工作项带有负责人、状态（`todo`、`in_progress`、`in_review`、`blocked`、`done`、`canceled`）、下一步动作、可选的证据与清单项，以及类型：内部步骤与有用户关卡的交付物。每个内部步骤都必须用一个已存在的有用户关卡的工作项作为 `parent`；有用户关卡的工作项是顶层交付物，不能带父项，因此层级最多一层。已有但父项缺失或非法的内部工作项，必须先补上合法父项或转为有用户关卡的工作项，才能再次写入。认领用 `op=claim`，它拒绝接管另一个负责人持有的工作项。给 `in_review` 的工作项新增未完成步骤会把它退回 `in_progress`，`done` 或 `canceled` 的工作项拒绝新增未完成步骤，因此复核始终覆盖它的全部步骤。状态迁移遵循一张表：`todo -> in_progress -> in_review -> done`，`blocked` 与 `canceled` 是旁路状态；`blocked` 必须写明原因，进入关卡至少要有一条证据记录或一条已备注的清单项，每次迁移都记入该工作项的历史。到达关卡时，负责人在工作项里记录带证据的清单、执行摘要和 `base..head` 范围，工作项随即进入 `in_review`。工作项可以附带交付文件：面板为每个文件显示一个按钮，点击即在右侧栏打开。用 `research_worklog` op=update 的 `deliverables: [{ label, path }]` 登记，`path` 相对项目根目录（也可以对 http(s) 链接使用 `url`）。文本、源代码、Markdown、HTML、CSV、图片、PDF 与 Office 文件在侧栏的预览标签页中打开；归档包、媒体文件或二进制实验产物无法预览，改由系统默认应用打开。reviewer 记录 PASS/FAIL；`done` 始终是用户的验收动作：侧栏对每个 `in_review` 工作项显示「确认完成 / 退回」，模型从不代写这一状态。

```text
research_worklog op=init                 # plan.json, no views
research_worklog op=update kind=gated    # a gate that needs the user
research_worklog op=claim                # take it as your role
research_worklog op=gate                 # in_review with evidence
research_state                           # the whole team state in one read
```

开启团队协作后，宿主还会注入它自己的 Agent Teams 策略，其中把 `team_task_*` 称作共享任务板。记录仍然留在这里：`team_task_*` 只用于不需要长期留档的内部分派，关卡、证据、决策、运行清单与用户验收都放在 `.research/worklog/` 和 `runs/`。完成的团队任务不能代替工作日志里的关卡验收。

`docs/` 目录是给用户看的产物，遵循同一套命名规则。编号只用于「系列」：报告系列按 `001-<slug>` 建目录——三位补零、只增不改、不重编号、允许跳号——并在 `docs/reports/INDEX.md` 记录编号、标题、日期与工作项 id。设计文档是一份 `docs/design/<design-id>.md`，论文是 `main.tex` 加 `NN-<slug>.tex` 分节，共用图是 `docs/figures/fig-<slug>.<ext>`，其余图随所属文档。一份交付物只保留一个正本：多格式共用词干（`report.md` 与 `report.docx`），修订直接替换文件、不加 `final`/`v2`；文件名用 ASCII slug，正文用用户的语言。每个路径都登记到该工作项的 `deliverables`。

完整的工作纪律写在 preset prompt 和项目的 `AGENTS.md` 里。

## Git 工作流

该模式在实质性工作开始时初始化持久追踪，由 agent 判断一个请求是真正的工作还是简单问题。在工作区尚未位于某个仓库之内时，agent 调用 `research_workspace_init`，它用 `plan.json` 初始化 `.research/worklog/` 并运行 `git init`。它绝不创建嵌套仓库，也绝不提交脚手架。

破坏性或风险较高的改动在按步骤命名的分支上进行，例如 `task/<title>+<id>`（其中的 id 是工作项 id，有用户关卡的和内部的都一样），而不是直接修改默认分支。工作项记录 base 与 head 提交，reviewer 以 `git diff <base>..<head>` 作为代码审查的依据，并仍然复跑验收检查。

分支只在该工作项被验收后合并，合并后删除。数据集、checkpoint、日志、缓存等生成物不入库。项目不是 git 仓库时，复核退回用文件哈希快照加工作项上记录的证据。

## 工作日志

可能跨会话的工作，在代码旁的项目根目录保留一份小而有限的记录。`.research/worklog/plan.json` 保存目标、当前里程碑、下一步、阻塞项和带日期的决策；每个工作项各有一份 `items/<id>.json`。`.research/worklog/PROGRESS.md` 另外提供一段简短、只追加的英文叙述，agent 恢复时读它，而它不重复工作项状态。

恢复时 agent 调用 `research_state`，然后只读它即将接手的那一个工作项，绝不整库读取；`session_search` 在会话历史可用时作为兜底，而不是记录本身。进度日志的篇幅由读取方的尾部上限约束，而不是靠改写历史。存储由工具写入，任何会话都不必复制模板。

## 团队模型配置

设置页为默认团队成员保留多个具名模型配置，下一次 spawn 时使用选中的那一个。

打开：

```text
Plugins → dsh-research-team-preset → research-team-settings → Configure
```

页面顶部的配置栏：

- **切换**下一次默认队友使用的配置（`团队配置` 下拉框）。
- **新建配置**追加一个含八个空角色行的配置。
- **配置名称**重命名选中的配置。名称必填、唯一，且最多 60 个字符。
- **删除配置**二次确认点击后删除选中的配置。最后一个配置无法删除。

每个配置中，每个默认成员各占一行：

- **Model**：一个下拉框，包含所有 provider 的模型，provider 分组标题不可点击。选择一个模型会同时设置 provider 和 model。
- **Reasoning effort**：第二个下拉框，包含所选模型声明的推理强度，外加一个「模型默认」选项。

空的 model 表示「继承 Lead 的路由」；空的 effort 表示「使用模型默认值」。省略 `model` 时，`spawn_teammate_with_model` 会读取选中配置中该角色的默认值；显式传入的 `model` 会覆盖它。角色没有配置路由时，该队友继承 Lead 路由。

路由在 spawn 时解析，先直接读 `$DSH_HOME/research-team-settings.json`，读不到才退回进程内的存储，因此即使会话是在「插件」页首次保存之前打开的，也能解析到已配置的路由。团队只限八个标准角色：`spawn_teammate_with_model` 接受一个角色（或与该角色相同的名字），拒绝其他名字，路由只由角色决定。它自行给每个成员分配别名（`builder-1`、`builder-2`……），并拒绝同角色的第二个在用成员。活动配置里该角色没有路由时，该队友继承 Lead 路由，工具结果会带一条 `diagnostics` 说明原因。Lead 可以调用 `research_team_routes` 读取当前配置表，不必猜 provider 和 model 名称。由 `research_team_member op=reset` 启动的替换成员使用该角色的同一路由；它的别名是自动生成的，使每个新的子会话都满足宿主“名字永久保留”的规则。

建议的能力层级，仅作为起点而非规则：

| 角色 | 建议层级 | 理由 |
| --- | --- | --- |
| `designer` | 最强 | 设计上的错误会让每一次运行都失效 |
| `advisor` | 最强，且与 designer 属于不同模型家族 | 独立批评需要不同的视角 |
| `builder` | 高 | 代码正确性与长上下文 |
| `reviewer` | 高，且与 builder、runner 属于不同模型家族 | 证据审计需要自己的视角 |
| `researcher` | 中高 | 基线与 SOTA 判断 |
| `writer` | 中 | 依据已核对证据进行有条理的写作 |
| `data` | 中低 | 借助工具进行流程化获取 |
| `runner` | 中低 | 工具可靠性重于深度推理 |

整个配置列表会一起保存，因此切换配置不会丢弃在另一个配置中所做的修改。页面在保存前校验名称，保存被拒绝时显示服务端的错误文本。

行名称很重要：`research-team-settings` 必须保持在**包根目录** `dsh-research-team-preset`。DSH 的 client 模块扫描器只会为精确的包根行发现 `dsh.client`；子路径名称会启动 host 插件，但永远不会加载页面。

### 设置存储位置

```text
$DSH_HOME/research-team-settings.json
```

```json
{
  "version": 2,
  "activeProfileId": "default",
  "profiles": [
    {
      "id": "default",
      "name": "Default profile",
      "roles": {
        "advisor": { "provider": "example-provider", "model": "example-model", "reasoningEffort": "high" },
        "designer": { "provider": "", "model": "", "reasoningEffort": "" },
        "researcher": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    },
    {
      "id": "p-example",
      "name": "快速实验",
      "roles": {
        "advisor": { "provider": "", "model": "", "reasoningEffort": "" }
      }
    }
  ]
}
```

- `activeProfileId` 指定下一个 teammate 使用的配置。该值缺失或未知时，服务端回退到第一个配置。
- 旧文件（`{ "roles": { ... } }` 或裸的角色映射）会在内存中迁移为单个名为 `Default profile` 的配置（中文界面显示为「默认配置」）；文件会在下一次保存时改写为配置结构。旧的 `POST { "roles": ... }` 只更新活动配置，因此旧脚本不会丢掉其他配置。
- JSON 文件是唯一事实来源。host 插件在启动时加载它；`getSettings()` 和 `modelForRole()` 会从中刷新，因此页面和下一个 teammate 都能看到最新值。
- 文件缺失或暂时无法读取时，会保留最后一次有效的内存快照，而不是将其清空。
- 设置文件**不在**本仓库中。请单独备份。它按 `DSH_HOME` 区分，而不是按 profile 区分。
- 不存储任何凭据；只保存配置名称和 provider/model/effort 字符串。
- 保存设置无需重启 DSH 即可生效：设置存储会重新读取文件，下一次 spawn 会解析活动配置。修改本插件自身的代码仍需重启 DSH，因为 host 部分在 host 层注册 WebSocket/HTTP 路由和「插件」页插槽。
- 0.1.0 版本修复了早期构建中的一个加载器 bug：文件把角色包在 `"roles"` 下，而旧加载器把整个对象传给角色规范化器，导致重启后设置全部为空。当前加载器会解包 `"roles"`，迁移旧文件，并兼容裸的角色映射。

## 配置参考

| 设置 | 位置 | 说明 |
| --- | --- | --- |
| Preset id | `cordis.patch.yml` | `research-lite` 或 `research-team`；新建会话时选择一个。团队模式的队友继承 `research-team`；Research Mode使用临时子代理 |
| Prompt | `prompt/` | 英文共享核心，由 `plugin/prompt.js` 挂载为预设 persona，另加上从 `prompt/roles/` 注入的逐 agent 角色段落；`plugin/roles.js` 还会把这些说明作为内置 skill 提供给手动重载 |
| `research-modeled-teammates.enabled` | `cordis.patch.yml` | 设为 `false` 可移除 `spawn_teammate_with_model`、`research_team_member` 及其服务包装 |
| `freshProvider` / `forkProvider` | `cordis.patch.yml` | modeled spawn 工具使用的 subagent provider；默认 `spawn` / `fork` |
| `research-team-settings` 行 | `cordis.patch.yml` | 顶层 host 行；保持包根名称 |
| `dsh-research-team-panel` 行 | `cordis.patch.yml` | 研究侧栏模块的顶层 host 行；按包名挂载 |
| 团队模型配置 | `$DSH_HOME/research-team-settings.json` | 具名配置；活动配置为八个默认角色提供 provider/model/reasoningEffort |

## 工作原理

`cordis.patch.yml` 声明两个预设 `research-team` 与 `research-lite` 以及顶层设置行。`research-team` 含 prompt 行、角色 brief 行、工具行与 modeled-teammates 子模块。prompt 行给所有成员挂载 `prompt/core.md`，并按 agent 追加其角色 brief；角色 brief 行仍把 `research-role-lead` 与其余八份说明作为内置 skill 提供，供手动重载。本预设还挂载 `@deepseek-ai/dsh-tool-subagent-control` 与 `@deepseek-ai/dsh-tool-agent-team`：profile 提供的是 subagent 与 agent-team 服务，而不是这些工具包，因此 `list_agents`、`send_message`、`wait_agent`、`interrupt_agent` 和 `team_task_*` 只在预设声明了它们时才存在。启动的队友继承这个预设，而不是再挂载一份；spawn 工具会拒绝队友作为调用者，因此只有 Lead 能创建队友。
- **协作账本**：`plugin/index.js` 在 preset 作用域注册一个英文账本段（`plugin:dsh-research-team-worklog`），并提供 `research_project` 解析当前项目根目录。
- **按角色路由与成员生命周期**：`plugin/modeled-teammates.js` 用 `AsyncLocalStorage` 包装 `subagents.startActivation`，只对 modeled spawn 注入 `agentOptions`，包括 `research_team_member op=reset` 的替换成员。路由由 `plugin/settings-file.js` 解析（启动时读取的设置 JSON），读不到才退回进程内存储，因此 preset 子模块从不依赖顶层设置行先填好那份存储。`research_team_member` 通过 `workspaceRegistry.archiveSession(id, { stopActivity: true })` 归档，通过 `unarchiveSession` 恢复，并把每次生命周期变更作为只追加的一行记录到 `.research/team/members.jsonl`；面板花名册跳过已归档的行。官方 Agent Teams 包未被修改。Cordis 对服务返回可追踪代理，因此包装器校验自身属性描述符，而不比较方法身份。
- **设置**：`settings/index.js` 加载/保存配置 JSON 文件并提供 `GET/POST /api/dsh-research-team-settings`；`client/index.js` 通过 `plugins.row.config` 注册「插件」页的配置编辑器。
- **刷新**：`plugin/settings-store.js` 持有内存快照，在每次读取和 spawn 时解析活动配置，并在读取失败时保留最后一次有效快照。

## 故障排查

### 设置似乎在重启后被重置

0.1.0 版本修复了已知原因：旧加载器把整个 `{ roles: ... }` 对象传给角色规范化器，导致设置全部为空。请更新到 0.1.0 或更高版本，重启 DSH，并检查：

- `$DSH_HOME/research-team-settings.json` 存在并且包含已保存的配置；
- 旧的 `{ "roles": ... }` 文件会显示为单个 `Default profile` 配置（中文界面显示为「默认配置」），并在下一次保存时改写为配置结构；
- `research-team-settings` 行的名称完全为 `dsh-research-team-preset`；
- 当前 host 运行的是本 checkout，而不是过期的已安装副本。

### 每个队友都跑在 Lead 的模型上

查看打印在成员第一条消息上方的 spawn 结果。应用了配置或显式路由时，它读作 `requested=<provider>/<model> effort=<effort>`；没有匹配到路由时读作 `requested=inherit (Lead route)` 并附一行 `note:`。`note:` 里点名某个角色，说明活动配置里该角色没有填 provider/model。

另外两种原因与配置文件无关：

- Lead 用了普通的委派工具而不是 `spawn_teammate_with_model`，绕过了按角色路由。persona 要求 Lead 不给 modeled 工具传 `model`，也不要因为不确定名字就退回普通工具；
- 保存设置时所处的 `DSH_HOME` 与运行中的 host 读取的不是同一个。对比 `research_team_routes` 打印的 `settings file:` 与 `echo $DSH_HOME`。

### 设置页没有出现在「插件」中

- 该行必须是包根，而不是 `dsh-research-team-preset/settings`。
- client 部分在安装后需要重启 DSH 并刷新浏览器。
- 检查 bundle 是否已在 profile 中启用。

### 团队工具缺失

在同一 profile 中启用 [`@deepseek-ai/dsh-agent-team`](https://github.com/deepseek-ai/deepseek-harness) 并重启。安装器不会为此提示。

### 侧栏里缺少某个工作项

研究面板从 `.research/worklog/items/` 读取工作项。用 `research_worklog` 登记或更新工作项；面板会在五秒内取到它。

### `spawn_teammate_with_model` 不可用

该子模块包装了一个内部 subagent 服务。DSH 升级可能改变激活结构。检查失败信息；如果包装器无法安装，请设置 `research-modeled-teammates.enabled: false`，重启，并使用该 profile 的委派工具。

### 预设未列出

确认 bundle 已安装并启用，重启 DSH，然后新建会话。Preset 声明在启动时加载。

### `research_project` 无法解析工作区

在 GUI 中把工作目录作为 DSH 项目/工作区打开，或传入已知项目；该工具不会猜测。

## 已知限制

- 按角色的模型路由是一个内部服务包装，不是官方的 Agent Teams 扩展。DSH 升级可能破坏它；回退方案见上文。
- profile 级依赖不会被自动安装或启用。本仓库记录它们，但不负责管理。
- 团队模型配置保存在 `$DSH_HOME` 下的独立 JSON 文件中；它们不属于 DSH 标准配置导出/备份的一部分。更换机器时请复制该文件。
- 模型菜单是带 provider 分组的原生 `<select>`，不是可搜索的自定义选择器。
- 该模式不会在会话启动时自动创建八名 teammate。Lead 按任务需要创建角色。
- 该模式绝不在已有仓库内部再初始化仓库，也绝不自行提交仓库脚手架。
- 成员可以使用一层 subagent；更深层的委派被有意禁用。

## 许可证

MIT。参见 [LICENSE](../LICENSE)。

## 致谢

本项目构建在 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 与 [Cordis](https://github.com/cordiverse/cordis) 之上。本 preset 把工作记录在项目工作日志里；团队工具来自官方的 Agent Teams profile bundle。感谢插件作者，以及在真实研究项目中试用该模式的每个人。

贡献与内部开发说明见 [DEVELOPMENT.md](../DEVELOPMENT.md)。
