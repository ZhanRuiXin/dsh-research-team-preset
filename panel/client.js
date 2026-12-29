window.__ModuleLoader__.load({
  id: 'dsh-research-team-panel',
  factory: (require) => {
    const module = { exports: {} }
    const exports = module.exports
    const React = require('react')
    const h = React.createElement
    /* A render error inside this bundle must not blank the whole pane: show it. */
    class RenderBoundary extends React.Component {
      constructor(props) {
        super(props)
        this.state = { error: '' }
      }
      static getDerivedStateFromError(error) {
        return { error: error instanceof Error ? error.message : String(error) }
      }
      componentDidCatch(error, info) {
        console.error('research-team render failed', error, info)
      }
      render() {
        if (this.state.error !== '') return h('div', { className: 'rtp-error' }, tf('面板渲染失败：{message}', { message: this.state.error }))
        return this.props.children
      }
    }

    /* --- panel copy: generated from panel/i18n.js by scripts/build-panel-i18n.mjs --- */
    const MESSAGES = {
      zh: {
        '输入': '输入',
        '模块': '模块',
        '输出': '输出',
        '数据': '数据',
        '目标': '目标',
        '说明': '说明',
        '方法': '方法',
        '模型': '模型',
        '实验': '实验',
        '流程': '流程',
        '已登记': '已登记',
        '待批准': '待批准',
        '已批准待启动': '已批准待启动',
        '运行中': '运行中',
        '已完成': '已完成',
        '已停止': '已停止',
        '失败': '失败',
        '已拒绝': '已拒绝',
        '进行中': '进行中',
        '待确认': '待确认',
        '阻塞': '阻塞',
        '待办': '待办',
        '完成': '完成',
        '通过': '通过',
        '等待': '等待',
        '已取消': '已取消',
        '空闲': '空闲',
        '启动中': '启动中',
        '需要你验收': '需要你验收',
        '内部步骤': '内部步骤',
        '有 {count} 个未关闭的内部步骤找不到父工作项，无法显示：{ids}': '有 {count} 个未关闭的内部步骤找不到父工作项，无法显示：{ids}',
        '阻塞：{text}': '阻塞：{text}',
        '取消：{text}': '取消：{text}',
        '证据 {count} 条': '证据 {count} 条',
        '清单 {done}/{total}': '清单 {done}/{total}',
        ' · 关联 {count}': ' · 关联 {count}',
        '关联架构': '关联架构',
        '未命名成员': '未命名成员',
        '未分配工作项': '未分配工作项',
        '旧版成员：名册来自会话早期的 team/member 记录': '旧版成员：名册来自会话早期的 team/member 记录',
        '模型：未知': '模型：未知',
        '模型：{model}': '模型：{model}',
        '当前任务：{title}': '当前任务：{title}',
        '上次任务：{title}': '上次任务：{title}',
        '状态：{status}': '状态：{status}',
        '下一步：{next}': '下一步：{next}',
        '（{since}更新）': '（{since}更新）',
        '（{effort}）': '（{effort}）',
        '刚刚': '刚刚',
        '{seconds} 秒前': '{seconds} 秒前',
        '{minutes} 分钟前': '{minutes} 分钟前',
        '{hours} 小时前': '{hours} 小时前',
        '{month}月{day}日': '{month}月{day}日',
        '{minutes} 分钟': '{minutes} 分钟',
        '{hours} 小时': '{hours} 小时',
        '{hours} 小时 {rest} 分': '{hours} 小时 {rest} 分',
        '{days} 天 {hours} 小时': '{days} 天 {hours} 小时',
        '缩小': '缩小',
        '放大': '放大',
        '中键拖动平移，工具栏缩放，双击适应窗口': '中键拖动平移，工具栏缩放，双击适应窗口',
        '文献接口未就绪，重启 DSH 后可用': '文献接口未就绪，重启 DSH 后可用',
        '实验审批方式已设为自动审批。': '实验审批方式已设为自动审批。',
        '实验审批方式已设为需要审批。': '实验审批方式已设为需要审批。',
        '工作项已确认完成。': '工作项已确认完成。',
        '工作项已退回进行中。': '工作项已退回进行中。',
        '实验已批准。': '实验已批准。',
        '实验已拒绝。': '实验已拒绝。',
        '实验已撤销。': '实验已撤销。',
        '打不开 {path}': '打不开 {path}',
        '无法在侧栏打开': '无法在侧栏打开',
        '已加入输入框': '已加入输入框',
        '已复制引用，粘贴到输入框': '已复制引用，粘贴到输入框',
        '尚未设置研究目标': '尚未设置研究目标',
        '架构': '架构',
        '标题：{title}': '标题：{title}',
        '已归档「{label}」。': '已归档「{label}」。',
        '已恢复「{label}」。': '已恢复「{label}」。',
        '团队': '团队',
        '还没有队友': '还没有队友',
        '把这张架构卡移出面板，可用 research_architecture 的 restore 操作恢复': '把这张架构卡移出面板，可用 research_architecture 的 restore 操作恢复',
        '归档': '归档',
        '已归档 {count}': '已归档 {count}',
        '隐藏已归档': '隐藏已归档',
        '恢复': '恢复',
        '自动归档': '自动归档',
        '自动归档本项目中不再使用的架构卡': '自动归档本项目中不再使用的架构卡',
        '已开启架构卡自动归档。': '已开启架构卡自动归档。',
        '已关闭架构卡自动归档。': '已关闭架构卡自动归档。',
        '暂无架构卡片': '暂无架构卡片',
        '调整架构图高度': '调整架构图高度',
        '拖动底部边缘调整高度，双击恢复默认': '拖动底部边缘调整高度，双击恢复默认',
        '单击或框选节点，针对它提问': '单击或框选节点，针对它提问',
        '已选择 {count} 个节点': '已选择 {count} 个节点',
        '引用': '引用',
        '工作项': '工作项',
        '隐藏已完成': '隐藏已完成',
    '收起': '收起',
    '展开': '展开',
      '暂无进行中或待启动的实验': '暂无进行中或待启动的实验',
        '已完成 {count}': '已完成 {count}',
        '仅显示最近 {shown} 条已完成，共 {total} 条': '仅显示最近 {shown} 条已完成，共 {total} 条',
        '暂无工作项': '暂无工作项',
        ' · 下一步 {next}': ' · 下一步 {next}',
        ' · 附件 {count}': ' · 附件 {count}',
        '交付文件': '交付文件',
        '{path}（未找到）': '{path}（未找到）',
        '确认完成': '确认完成',
        '退回': '退回',
        '实验审批方式': '实验审批方式',
        '需要审批': '需要审批',
        '自动审批': '自动审批',
        '暂无实验记录': '暂无实验记录',
        '研究插件后端版本已过期。请在任务结束后重载插件或重启 DSH。': '研究插件后端版本已过期。请在任务结束后重载插件或重启 DSH。',
        '本次忽略': '本次忽略',
        '实验策略': '实验策略',
        '调度详情': '调度详情',
        '阻塞 {count}': '阻塞 {count}',
        '阻塞中': '阻塞中',
        '可启动 {count} 项': '可启动 {count} 项',
        '种子：{seeds}': '种子：{seeds}',
        '策略不可读，已暂停派发建议。': '策略不可读，已暂停派发建议。',
        '缺少审批凭据': '缺少审批凭据',
        '启动顺序冲突': '启动顺序冲突',
        '实验策略 · 默认资源 {resource} · 队列目标 {depth}': '实验策略 · 默认资源 {resource} · 队列目标 {depth}',
        '目标：{text}': '目标：{text}',
        '约束：{text}': '约束：{text}',
        '独占资源 {resource}': '独占资源 {resource}',
        '运行中 {running} · 已批准 {approved} · 就绪 {ready}/{target} · 缺口 {gap}': '运行中 {running} · 已批准 {approved} · 就绪 {ready}/{target} · 缺口 {gap}',
        '可启动 {dispatch}': '可启动 {dispatch}',
        '下一项 {next}': '下一项 {next}',
        '等待依赖 {names}': '等待依赖 {names}',
        '登记运行 {time}': '登记运行 {time}',
        '距上次结束 {time}': '距上次结束 {time}',
        '{seconds} 秒': '{seconds} 秒',
        '登记时长合并重叠区间，不代表硬件占用。': '登记时长合并重叠区间，不代表硬件占用。',
        '负责人 {name}': '负责人 {name}',
        '预计 {eta}': '预计 {eta}',
        '已准备': '已准备',
        '未准备': '未准备',
        '优先级 {priority}': '优先级 {priority}',
        '预算来源：{source}': '预算来源：{source}',
        '估算': '估算',
        '用户限定': '用户限定',
        '环境限定': '环境限定',
        '异常停止': '异常停止',
        '已进行 {elapsed}': '已进行 {elapsed}',
        '用时 {elapsed}': '用时 {elapsed}',
        '预算 {budget}': '预算 {budget}',
        '已批准': '已批准',
        '问题：{text}': '问题：{text}',
        '假设：{text}': '假设：{text}',
        '判定：{text}': '判定：{text}',
        '原因：{text}': '原因：{text}',
        '证据：{text}': '证据：{text}',
        '开始 {time}': '开始 {time}',
        ' · 结束 {time}': ' · 结束 {time}',
        '撤销 {time}': '撤销 {time}',
        '批准': '批准',
        '拒绝': '拒绝',
        '撤销': '撤销',
        '文献': '文献',
        '读取文献…': '读取文献…',
        '还没有文献分类': '还没有文献分类',
        '暂无条目': '暂无条目',
        '未署名': '未署名',
        '代码': '代码',
        '配置': '配置',
        '启动': '启动',
        '复核': '复核',
        '最近动态': '最近动态',
        '还没有动态': '还没有动态',
        '进展': '进展',
        '决策': '决策',
        '证据': '证据',
        '状态': '状态',
        '动态': '动态',
        '新登记': '新登记',
        '复制 {citation}': '复制 {citation}',
        '已复制 {citation} 引用': '已复制 {citation} 引用',
        '插入引用到会话输入框': '插入引用到会话输入框',
        '插入引用到输入框': '插入引用到输入框',
        '@工作项 #{id}「{title}」': '@工作项 #{id}「{title}」',
        '@实验 {name}': '@实验 {name}',
        '打开': '打开',
        '在 Zotero 中打开': '在 Zotero 中打开',
        '已在 Zotero 中打开': '已在 Zotero 中打开',
        '已用默认应用打开': '已用默认应用打开',
        '打开失败': '打开失败',
        '科研': '科研',
        '团队状态：架构、工作项与实验': '团队状态：架构、工作项与实验',
        '阻塞项决策方式': '阻塞项决策方式',
        '人工决策': '人工决策',
        '智能决策': '智能决策',
        '阻塞项改由 advisor 决策。': '阻塞项改由 advisor 决策。',
        '阻塞项改由你决策。': '阻塞项改由你决策。',
        '面板渲染失败：{message}': '面板渲染失败：{message}',
        '操作失败：{message}': '操作失败：{message}',
        '面板请求必须来自本机界面': '面板请求必须来自本机界面',
        '找不到这个会话所属的项目': '找不到这个会话所属的项目',
        '不支持这个请求方式': '不支持这个请求方式',
        '审批模式只能是 required 或 auto': '审批模式只能是 required 或 auto',
        '决策方式只能是 human 或 advisor': '决策方式只能是 human 或 advisor',
        '决定只能是 approved 或 rejected': '决定只能是 approved 或 rejected',
        'Zotero 条目必须是 8 位 key': 'Zotero 条目必须是 8 位 key',
        '找不到这张架构卡': '找不到这张架构卡',
        '备注内容为空': '备注内容为空',
        '未知操作': '未知操作',
        '架构图组件加载失败': '架构图组件加载失败',
        '正在加载图形组件': '正在加载图形组件',
        '画布会在组件就绪后出现': '画布会在组件就绪后出现',
        '打开架构图 {label}': '打开架构图 {label}'
      },
      en: {
        '输入': 'Input',
        '模块': 'Module',
        '输出': 'Output',
        '数据': 'Data',
        '目标': 'Target',
        '说明': 'Note',
        '方法': 'Method',
        '模型': 'Model',
        '实验': 'Experiment',
        '流程': 'Pipeline',
        '已登记': 'Registered',
        '待批准': 'Needs approval',
        '已批准待启动': 'Approved, not started',
        '运行中': 'Running',
        '已完成': 'Completed',
        '已停止': 'Stopped',
        '失败': 'Failed',
        '已拒绝': 'Rejected',
        '进行中': 'In progress',
        '待确认': 'Needs review',
        '阻塞': 'Blocked',
        '待办': 'To do',
        '完成': 'Done',
        '通过': 'Passed',
        '等待': 'Waiting',
        '已取消': 'Canceled',
        '空闲': 'Idle',
        '启动中': 'Starting',
        '需要你验收': 'Needs your sign-off',
        '内部步骤': 'Internal step',
        '有 {count} 个未关闭的内部步骤找不到父工作项，无法显示：{ids}': '{count} open internal steps name a parent work item the panel does not have, so they stay off the list: {ids}',
        '阻塞：{text}': 'Blocked: {text}',
        '取消：{text}': 'Canceled: {text}',
        '证据 {count} 条': 'Evidence: {count}',
        '清单 {done}/{total}': 'Checklist {done}/{total}',
        ' · 关联 {count}': ' · Linked {count}',
        '关联架构': 'Linked architecture',
        '未命名成员': 'Unnamed member',
        '未分配工作项': 'No work item assigned',
        '旧版成员：名册来自会话早期的 team/member 记录': 'Legacy member: this roster entry comes from early team/member records in the session',
        '模型：未知': 'Model: unknown',
        '模型：{model}': 'Model: {model}',
        '当前任务：{title}': 'Current task: {title}',
        '上次任务：{title}': 'Last task: {title}',
        '状态：{status}': 'Status: {status}',
        '下一步：{next}': 'Next: {next}',
        '（{since}更新）': ' (updated {since})',
        '（{effort}）': ' ({effort})',
        '刚刚': 'Just now',
        '{seconds} 秒前': '{seconds}s ago',
        '{minutes} 分钟前': '{minutes} min ago',
        '{hours} 小时前': '{hours} h ago',
        '{month}月{day}日': '{month}/{day}',
        '{minutes} 分钟': '{minutes} min',
        '{hours} 小时': '{hours} h',
        '{hours} 小时 {rest} 分': '{hours} h {rest} min',
        '{days} 天 {hours} 小时': '{days} d {hours} h',
        '缩小': 'Zoom out',
        '放大': 'Zoom in',
        '中键拖动平移，工具栏缩放，双击适应窗口': 'Middle-drag to pan, the toolbar to zoom, double-click to fit',
        '文献接口未就绪，重启 DSH 后可用': 'The literature API is not ready yet; restart DSH to enable it',
        '实验审批方式已设为自动审批。': 'Experiment approval is now automatic.',
        '实验审批方式已设为需要审批。': 'Experiment approval is now required.',
        '工作项已确认完成。': 'Work item confirmed complete.',
        '工作项已退回进行中。': 'Work item moved back to in progress.',
        '实验已批准。': 'Experiment approved.',
        '实验已拒绝。': 'Experiment rejected.',
        '实验已撤销。': 'Experiment withdrawn.',
        '打不开 {path}': 'Cannot open {path}',
        '无法在侧栏打开': 'Cannot open it in the sidebar',
        '已加入输入框': 'Added to the input box',
        '已复制引用，粘贴到输入框': 'Quote copied; paste it into the input box',
        '尚未设置研究目标': 'No research objective yet',
        '架构': 'Architecture',
        '标题：{title}': 'Title: {title}',
        '已归档「{label}」。': 'Archived "{label}".',
        '已恢复「{label}」。': 'Restored "{label}".',
        '团队': 'Team',
        '还没有队友': 'No teammates yet',
        '把这张架构卡移出面板，可用 research_architecture 的 restore 操作恢复': 'Take this architecture card off the panel; bring it back with the restore operation of research_architecture',
        '归档': 'Archive',
        '已归档 {count}': 'Archived {count}',
        '隐藏已归档': 'Hide archived',
        '恢复': 'Restore',
        '自动归档': 'Auto-archive',
        '自动归档本项目中不再使用的架构卡': 'Automatically archive unused architecture cards in this project',
        '已开启架构卡自动归档。': 'Auto-archive enabled for architecture cards.',
        '已关闭架构卡自动归档。': 'Auto-archive disabled for architecture cards.',
        '暂无架构卡片': 'No architecture cards yet',
        '调整架构图高度': 'Resize the architecture diagram',
        '拖动底部边缘调整高度，双击恢复默认': 'Drag the bottom edge to resize; double-click to reset',
        '单击或框选节点，针对它提问': 'Click or drag-select nodes to ask about them',
        '已选择 {count} 个节点': 'Nodes selected: {count}',
        '引用': 'Cite',
        '工作项': 'Work items',
        '隐藏已完成': 'Hide completed',
    '收起': 'Collapse',
    '展开': 'Expand',
      '暂无进行中或待启动的实验': 'No active or queued runs',
        '已完成 {count}': 'Completed: {count}',
        '仅显示最近 {shown} 条已完成，共 {total} 条': 'Showing the latest {shown} completed runs of {total}',
        '暂无工作项': 'No work items yet',
        ' · 下一步 {next}': ' · Next: {next}',
        ' · 附件 {count}': ' · Attachments: {count}',
        '交付文件': 'Deliverables',
        '{path}（未找到）': '{path} (not found)',
        '确认完成': 'Confirm',
        '退回': 'Send back',
        '实验审批方式': 'Experiment approval',
        '需要审批': 'Requires approval',
        '自动审批': 'Automatic',
        '暂无实验记录': 'No experiments yet',
        '研究插件后端版本已过期。请在任务结束后重载插件或重启 DSH。': 'The research plugin backend is out of date. Reload the plugin or restart DSH after active tasks finish.',
        '本次忽略': 'Dismiss for now',
        '实验策略': 'Experiment policy',
        '调度详情': 'Dispatch details',
        '阻塞 {count}': 'Blocked: {count}',
        '阻塞中': 'Blocked',
        '可启动 {count} 项': 'Ready to start: {count}',
        '种子：{seeds}': 'Seeds: {seeds}',
        '策略不可读，已暂停派发建议。': 'Policy unreadable. Dispatch advice paused.',
        '缺少审批凭据': 'Missing approval',
        '启动顺序冲突': 'Launch order conflict',
        '实验策略 · 默认资源 {resource} · 队列目标 {depth}': 'Experiment policy · Default resource {resource} · Queue target {depth}',
        '目标：{text}': 'Objective: {text}',
        '约束：{text}': 'Constraints: {text}',
        '独占资源 {resource}': 'Exclusive resource {resource}',
        '运行中 {running} · 已批准 {approved} · 就绪 {ready}/{target} · 缺口 {gap}': 'Running {running} · Approved {approved} · Ready {ready}/{target} · Gap {gap}',
        '可启动 {dispatch}': 'Can start {dispatch}',
        '下一项 {next}': 'Next {next}',
        '等待依赖 {names}': 'Waiting for dependencies: {names}',
        '登记运行 {time}': 'Recorded runtime {time}',
        '距上次结束 {time}': 'Since last finish {time}',
        '{seconds} 秒': '{seconds} s',
        '登记时长合并重叠区间，不代表硬件占用。': 'Recorded times merge overlapping intervals and do not measure hardware usage.',
        '负责人 {name}': 'Owner {name}',
        '预计 {eta}': 'ETA {eta}',
        '已准备': 'Prepared',
        '未准备': 'Not prepared',
        '优先级 {priority}': 'Priority {priority}',
        '预算来源：{source}': 'Budget source: {source}',
        '估算': 'Estimate',
        '用户限定': 'User limit',
        '环境限定': 'Environment limit',
        '异常停止': 'Abnormal stop',
        '已进行 {elapsed}': 'Running for {elapsed}',
        '用时 {elapsed}': 'Took {elapsed}',
        '预算 {budget}': 'Budget {budget}',
        '已批准': 'Approved',
        '问题：{text}': 'Question: {text}',
        '假设：{text}': 'Hypothesis: {text}',
        '判定：{text}': 'Decision rule: {text}',
        '原因：{text}': 'Reason: {text}',
        '证据：{text}': 'Evidence: {text}',
        '开始 {time}': 'Started {time}',
        ' · 结束 {time}': ' · ended {time}',
        '撤销 {time}': 'Withdrawn {time}',
        '批准': 'Approve',
        '拒绝': 'Reject',
        '撤销': 'Withdraw',
        '文献': 'Literature',
        '读取文献…': 'Loading literature…',
        '还没有文献分类': 'No literature categories yet',
        '暂无条目': 'No entries',
        '未署名': 'No author',
        '代码': 'Code',
        '配置': 'Config',
        '启动': 'Launcher',
        '复核': 'Review',
        '最近动态': 'Recent activity',
        '还没有动态': 'No recent activity yet',
        '进展': 'Progress',
        '决策': 'Decision',
        '证据': 'Evidence',
        '状态': 'Status',
        '动态': 'Activity',
        '新登记': 'New',
        '复制 {citation}': 'Copy {citation}',
        '已复制 {citation} 引用': 'Copied {citation}',
        '插入引用到会话输入框': 'Insert the citation into the chat input',
        '插入引用到输入框': 'Insert the reference into the chat input',
        '@工作项 #{id}「{title}」': '@Work item #{id} "{title}"',
        '@实验 {name}': '@Experiment {name}',
        '打开': 'Open',
        '在 Zotero 中打开': 'Open in Zotero',
        '已在 Zotero 中打开': 'Opened in Zotero',
        '已用默认应用打开': 'Opened with the default application',
        '打开失败': 'Could not open',
        '科研': 'Research',
        '团队状态：架构、工作项与实验': 'Team status: architecture, work items and experiments',
        '阻塞项决策方式': 'Blocker decisions',
        '人工决策': 'Human',
        '智能决策': 'Advisor',
        '阻塞项改由 advisor 决策。': 'Blockers are decided by the advisor now.',
        '阻塞项改由你决策。': 'Blockers are yours to decide now.',
        '面板渲染失败：{message}': 'The panel failed to render: {message}',
        '操作失败：{message}': 'Operation failed: {message}',
        '面板请求必须来自本机界面': 'Panel requests must come from the local window',
        '找不到这个会话所属的项目': 'Cannot resolve the project for this session',
        '不支持这个请求方式': 'This request method is not supported',
        '审批模式只能是 required 或 auto': 'Approval mode must be required or auto',
        '决策方式只能是 human 或 advisor': 'Decision mode must be human or advisor',
        '决定只能是 approved 或 rejected': 'Decision must be approved or rejected',
        'Zotero 条目必须是 8 位 key': 'The Zotero item id must be an 8-character key',
        '找不到这张架构卡': 'No such architecture card',
        '备注内容为空': 'The note is empty',
        '未知操作': 'Unknown operation',
        '架构图组件加载失败': 'The architecture canvas failed to load',
        '正在加载图形组件': 'Loading the drawing component',
        '画布会在组件就绪后出现': 'The canvas appears once the component is ready',
        '打开架构图 {label}': 'Open the architecture card {label}'
      }
    }

    /* Chinese unless the code explicitly asks for another language: the panel is
       Chinese by default, exactly as it was before it followed the DSH setting. */
    function normalizeLocale(value) {
      const code = String(value === undefined || value === null ? '' : value).trim().toLowerCase()
      if (code === '') return 'zh'
      return code.startsWith('zh') ? 'zh' : 'en'
    }

    let active = 'zh'
    const listeners = new Set()

    /* Snapshot for React: `get` is the store's current locale code. */
    function get() {
      return active
    }

    /* Push the DSH locale into the store; subscribers re-render only on a change. */
    function setLocale(value) {
      const next = normalizeLocale(value)
      if (next === active) return active
      active = next
      for (const listener of Array.from(listeners)) {
        try {
          listener()
        } catch (error) {
          void error
        }
      }
      return active
    }

    function subscribe(listener) {
      if (typeof listener !== 'function') return () => {}
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    }

    /* `english` is the escape hatch for one Chinese word with two English senses
       (引用 is "Quote" on the architecture card and "Cite" in the literature list). */
    function t(text, english) {
      if (active !== 'en') return text
      if (english !== undefined && english !== null) return english
      const translated = MESSAGES.en[text]
      return translated === undefined ? text : translated
    }

    /* Chinese templates stay the keys; the English dictionary replaces the whole
       pattern before the variables are filled in. */
    function tf(pattern, vars) {
      const template = t(pattern)
      if (vars === undefined || vars === null) return template
      return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (whole, name) => {
        const value = vars[name]
        return value === undefined || value === null ? whole : String(value)
      })
    }
    /* --- end panel copy --- */

    /* ---------------------------------------------------------------- */
    /* Research sidebar: team state and architecture cards.              */
    /* ---------------------------------------------------------------- */

    const PANEL_ROUTE = '/api/dsh-research-team-panel'
const LITERATURE_ROUTE = '/api/dsh-research-team-literature'

    const KIND_LABELS = {
      input: '输入',
      module: '模块',
      output: '输出',
      data: '数据',
      loss: '目标',
      note: '说明'
    }
    const CARD_KIND_LABELS = {
      method: '方法',
      model: '模型',
      experiment: '实验',
      pipeline: '流程'
    }

    function formatSince(iso) {
      if (typeof iso !== 'string' || iso === '') return ''
      const then = Date.parse(iso)
      if (Number.isNaN(then)) return ''
      const seconds = Math.max(0, Math.round((Date.now() - then) / 1000))
      if (seconds < 60) return tf('{seconds} 秒前', { seconds })
      const minutes = Math.round(seconds / 60)
      if (minutes < 60) return tf('{minutes} 分钟前', { minutes })
      const hours = Math.round(minutes / 60)
      if (hours < 48) return tf('{hours} 小时前', { hours })
      const date = new Date(then)
      return tf('{month}月{day}日', { month: date.getMonth() + 1, day: date.getDate() })
    }

    const NODE_FONT = 14
    const NODE_PAD_X = 12
    const NODE_MIN_W = 96
    const NODE_MAX_W = 220
    const NODE_LINE_H = 18
    const NODE_MIN_H = 42
    const DESC_FONT = 12.5
    const DESC_LINE_H = 16
    const DESC_GAP = 3
    const DESC_MAX_LINES = 3
    const KIND_BADGE_H = 16
    const KIND_BADGE_GAP = 3
    const TIP_DESC_MAX = 120

    /* The hover card is a preview; keep it readable even for a legacy card
       whose description predates the save limit. */
    function tipText(value) {
      const text = String(value ?? '').trim()
      const chars = Array.from(text)
      return chars.length <= TIP_DESC_MAX ? text : `${chars.slice(0, TIP_DESC_MAX).join('')}…`
    }

    /* Deterministic box metrics mirrored from plugin/index.js ARCH_NODE_TEXT:
       the panel and the layout tool must agree, or a card that checks clean
       server-side draws as overlapped boxes here. */
    function nodeWidthOf(text, fontSize = NODE_FONT) {
      let width = 0
      for (const char of String(text ?? '')) width += /[\u3400-\u9fff]/.test(char) ? fontSize : fontSize * 0.55
      return width
    }

    /* CJK breaks per character, Latin per word, over-long lines split by width. */
    function wrapNodeText(value, limit, fontSize) {
      const words = []
      let buffer = ''
      for (const char of String(value ?? '')) {
        if (/[\u3400-\u9fff]/.test(char) || char === ' ') {
          if (buffer !== '') { words.push(buffer); buffer = '' }
          words.push(char)
        } else buffer += char
      }
      if (buffer !== '') words.push(buffer)
      const lines = []
      let line = ''
      let width = 0
      for (const word of words) {
        const advance = nodeWidthOf(word, fontSize)
        if (word !== ' ' && width > 0 && width + advance > limit) { lines.push(line.trimEnd()); line = ''; width = 0 }
        line += word
        width += advance
        while (width > limit && line.length > 1) {
          let keep = ''
          let used = 0
          for (const char of line) {
            const size = /[\u3400-\u9fff]/.test(char) ? fontSize : fontSize * 0.55
            if (used + size > limit && keep !== '') break
            keep += char
            used += size
          }
          lines.push(keep.trimEnd())
          line = line.slice(keep.length)
          width = nodeWidthOf(line, fontSize)
        }
      }
      lines.push(line.trimEnd())
      return lines.length === 0 ? [''] : lines
    }

    function wrapNodeLabel(label, width = NODE_MAX_W - NODE_PAD_X * 2) {
      return wrapNodeText(label, Math.max(24, width), NODE_FONT)
    }

    /* Width follows the label; height adds the kind badge row, two title lines
       and description. Same rule as the server's architectureNodeBox. */
    function sizeNode(node) {
      const label = String(node.label ?? '')
      const w = Math.min(NODE_MAX_W, Math.max(NODE_MIN_W, Math.ceil(nodeWidthOf(label) + NODE_PAD_X * 2)))
      const lines = wrapNodeLabel(label, w - NODE_PAD_X * 2)
      const visible = Math.min(2, lines.length)
      const description = String(node.description ?? '').trim()
      const descriptionLines = description === ''
        ? []
        : wrapNodeText(description, Math.max(24, w - NODE_PAD_X * 2), DESC_FONT)
      const visibleDesc = Math.min(DESC_MAX_LINES, descriptionLines.length)
      const descriptionHeight = visibleDesc === 0 ? 0 : visibleDesc * DESC_LINE_H + DESC_GAP
      return {
        id: node.id,
        label: node.label,
        kind: node.kind,
        x: Number(node.x) || 0,
        y: Number(node.y) || 0,
        w,
        h: Math.max(NODE_MIN_H, visible * NODE_LINE_H + 14 + KIND_BADGE_H + KIND_BADGE_GAP + descriptionHeight),
        lines,
        descriptionLines,
        descriptionTruncated: descriptionLines.length > DESC_MAX_LINES,
        fontSize: NODE_FONT
      }
    }

    /* In review is the one status where the work is finished and only the
       user's acceptance is missing, so it must not share the amber tone of
       waiting and needs approval. The business blue reads as "yours to check"
       and stays distinct from in progress, which uses the neutral brand tone. */
    function statusTone(status) {
      const value = String(status ?? '').toLowerCase()
      if (value === 'awaiting_approval' || value === 'planned') return 'var(--dsw-alias-state-warn-primary)'
      if (value === 'approved') return 'var(--dsw-alias-state-business-primary)'
      if (value === 'completed') return 'var(--dsw-alias-state-success-primary)'
      if (value === 'stopped') return 'var(--dsw-alias-label-secondary)'
      if (value === 'rejected' || value === 'failed') return 'var(--dsw-alias-state-error-primary)'
      if (value === 'in_progress' || value === 'running') return 'var(--dsw-alias-brand-primary)'
      if (value === 'blocked' || value === 'failed') return 'var(--dsw-alias-state-error-primary)'
      if (value === 'in_review') return 'var(--dsw-alias-state-business-primary)'
      if (value === 'waiting') return 'var(--dsw-alias-state-warn-primary)'
      if (value === 'done' || value === 'passed') return 'var(--dsw-alias-state-success-primary)'
      return 'var(--dsw-alias-label-tertiary)'
    }

    const STATUS_LABELS = {
      planned: '已登记',
      awaiting_approval: '待批准',
      approved: '已批准待启动',
      running: '运行中',
      completed: '已完成',
      stopped: '已停止',
      failed: '失败',
      rejected: '已拒绝',
      in_progress: '进行中',
      in_review: '待确认',
      blocked: '阻塞',
      todo: '待办',
      done: '完成',
      failed: '失败',
      passed: '通过',
      waiting: '等待',
      canceled: '已取消'
    }

    /* One line of detail shown only when a work item row is expanded. */
function entryExtra(entry, depth = 0) {
  return [
    depth > 0 ? t('内部步骤') : entry.kind === 'gated' ? t('需要你验收') : entry.kind === 'internal' ? t('内部步骤') : '',
    entry.blocked ? tf('阻塞：{text}', { text: entry.blocked }) : '',
    entry.reason ? tf('取消：{text}', { text: entry.reason }) : '',
    entry.evidenceCount ? tf('证据 {count} 条', { count: entry.evidenceCount }) : '',
    entry.checklistTotal ? tf('清单 {done}/{total}', { done: entry.checklistDone || 0, total: entry.checklistTotal }) : ''
  ].filter(Boolean).join(' · ')
}

function statusLabel(status) {
      const value = String(status ?? '').toLowerCase()
      return t(STATUS_LABELS[value] || String(status || ''))
    }

    const ACTIVITY_LABELS = { progress: '进展', decision: '决策', evidence: '证据', status: '状态' }

    function activitySummary(row) {
      const raw = String(row?.summary ?? '').trim()
      if (row?.type === 'status') {
        const parts = raw.split(/\s*->\s*/)
        if (parts.length === 2) {
          return `${parts[0] === 'new' ? t('新登记') : statusLabel(parts[0])} → ${statusLabel(parts[1])}`
        }
      }
      return raw
    }

    function activityTypeLabel(type) {
      return t(ACTIVITY_LABELS[type] || '动态')
    }

    function activityTone(type) {
      if (type === 'decision') return 'var(--dsw-alias-state-business-primary)'
      if (type === 'evidence') return 'var(--dsw-alias-state-success-primary)'
      if (type === 'status') return 'var(--dsw-alias-state-warn-primary)'
      return 'var(--dsw-alias-brand-primary)'
    }

    function activityTime(at) {
      const stamp = String(at ?? '')
      return stamp.length >= 16 ? stamp.slice(5, 16).replace('T', ' ') : stamp
    }

    const MEMBER_LABELS = {
      running: '运行中',
      inactive: '空闲',
      provisioning: '启动中',
      failed: '失败'
    }

    function memberLabel(status) {
      const value = String(status ?? '').toLowerCase()
      return t(MEMBER_LABELS[value] || '空闲')
    }

    function memberBrief(member) {
      const lines = []
      const running = String(member.status ?? '').toLowerCase() === 'running'
      lines.push(member.role === 'lead'
        ? `${member.name || 'lead'} · ${memberLabel(member.status)}`
        : `${member.name || t('未命名成员')} · ${memberLabel(member.status)}`)
      const item = member.item
      if (item !== null && item !== undefined) {
        const when = item.updated ? tf('（{since}更新）', { since: formatSince(item.updated) }) : ''
        const title = String(item.title ?? '').trim() || `#${item.id}`
        lines.push(running ? tf('当前任务：{title}', { title }) : tf('上次任务：{title}', { title }))
        lines.push(tf('状态：{status}', { status: statusLabel(item.status) }) + when)
        if (item.next) lines.push(tf('下一步：{next}', { next: item.next }))
      } else {
        lines.push(t('未分配工作项'))
      }
      if (member.legacy === true) lines.push(t('旧版成员：名册来自会话早期的 team/member 记录'))
      const model = shortModel(member.model)
      if (model !== '') {
        const suffix = member.effort ? tf('（{effort}）', { effort: member.effort }) : ''
        lines.push(tf('模型：{model}', { model: model + suffix }))
      } else {
        lines.push(t('模型：未知'))
      }
      return lines.join('\n')
    }

    function shortModel(model) {
      const text = String(model ?? '')
      if (text === '') return ''
      const tail = text.split('/').pop()
      return tail.length > 22 ? `${tail.slice(0, 21)}…` : tail
    }

    function formatElapsed(ms) {
      const value = Number(ms)
      if (!Number.isFinite(value) || value < 0) return ''
      if (value < 60 * 1000) return t('刚刚')
      const minutes = Math.floor(value / 60000)
      if (minutes < 60) return tf('{minutes} 分钟', { minutes })
      const hours = Math.floor(minutes / 60)
      const rest = minutes % 60
      if (hours < 24) return rest === 0 ? tf('{hours} 小时', { hours }) : tf('{hours} 小时 {rest} 分', { hours, rest })
      const days = Math.floor(hours / 24)
      return tf('{days} 天 {hours} 小时', { days, hours: hours % 24 })
    }

    function queueTime(ms) {
      if (!Number.isFinite(ms) || ms < 0) return ''
      return ms < 60000 ? tf('{seconds} 秒', { seconds: Math.floor(ms / 1000) }) : formatElapsed(ms)
    }

    function runContact(entry) {
      return [entry.owner && tf('负责人 {name}', { name: entry.owner }), entry.eta && tf('预计 {eta}', { eta: entry.eta })].filter(Boolean).join(' · ')
    }

    function budgetSourceLabel(source) {
      if (source === 'estimate') return t('估算')
      if (source === 'user') return t('用户限定')
      if (source === 'environment') return t('环境限定')
      return String(source)
    }

    function readinessChips(entry) {
      const items = [
        ['代码', entry.codeReady === true],
        ['配置', entry.configReady === true],
        ['启动', entry.launcherReady === true],
        ['复核', entry.reviewReady === true]
      ]
      return h('div', { key: 'ready', className: 'rtp-ready-row' }, items.map(([label, ok]) => h('span', {
        key: label,
        className: ok ? 'rtp-ready is-ok' : 'rtp-ready'
      }, `${ok ? '✓' : '○'} ${t(label)}`)))
    }

    function queueBlocker(entry) {
      const reason = String(entry.reason || '')
      const detail = reason === 'not prepared' ? t('未准备')
        : reason === 'missing approval' ? t('缺少审批凭据')
        : reason.startsWith('dependencies: ') ? tf('等待依赖 {names}', { names: reason.slice('dependencies: '.length) }) : reason
      return h('details', { key: `blocked:${entry.name}`, className: 'rtp-blocker' }, [
        h('summary', { key: 'name' }, entry.name),
        h('div', { key: 'reason' }, tf('阻塞：{text}', { text: detail })),
        entry.owner || entry.eta ? h('div', { key: 'contact' }, runContact(entry)) : null
      ])
    }

    function pipelineSummary({ pipeline, policy }) {
      if (policy?.error) return h('div', { key: 'pipeline', role: 'alert', className: 'rtp-error' }, t('策略不可读，已暂停派发建议。'))
      const resources = Array.isArray(pipeline?.resources) ? pipeline.resources : []
      if (!resources.length && !policy?.objective && !policy?.constraints && !policy?.resource) return null
      const policyTitle = policy?.resource ? tf('实验策略 · 默认资源 {resource} · 队列目标 {depth}', { resource: policy.resource, depth: policy.queueDepth }) : t('实验策略')
      const blocked = resources.reduce((count, row) => count + (row.blocked?.length || 0), 0)
      const dispatch = resources.filter(row => row.dispatch).length
      return h('details', { key: 'pipeline', className: 'rtp-pipeline' }, [
        h('summary', { key: 'title' }, [
          t('调度详情'),
          dispatch ? h('span', { key: 'ready' }, tf('可启动 {count} 项', { count: dispatch })) : null,
          blocked ? h('span', { key: 'blocked', className: 'rtp-warning' }, tf('阻塞 {count}', { count: blocked })) : null
        ]),
        policy?.objective || policy?.constraints ? h('div', { key: 'policy', className: 'rtp-resource' }, [
          h('strong', { key: 'title' }, policyTitle),
          policy.objective ? h('div', { key: 'objective' }, tf('目标：{text}', { text: policy.objective })) : null,
          policy.constraints ? h('div', { key: 'constraints' }, tf('约束：{text}', { text: policy.constraints })) : null
        ]) : policy?.resource ? h('div', { key: 'policy' }, policyTitle) : null,
        ...resources.map(row => h('div', { key: `resource:${row.resource}`, className: 'rtp-resource' }, [
          h('strong', { key: 'name' }, tf('独占资源 {resource}', row)),
          h('div', { key: 'queue' }, tf('运行中 {running} · 已批准 {approved} · 就绪 {ready}/{target} · 缺口 {gap}', row)),
          row.dispatch ? h('strong', { key: 'dispatch' }, tf('可启动 {dispatch}', row))
            : row.next ? h('div', { key: 'next' }, tf('下一项 {next}', row)) : null,
          ...(row.blocked || []).map(queueBlocker),
          h('div', { key: 'time' }, [
            tf('登记运行 {time}', { time: queueTime(row.busyMs) }),
            !row.running && Number.isFinite(row.idleMs) ? tf('距上次结束 {time}', { time: queueTime(row.idleMs) }) : ''
          ].filter(Boolean).join(' · '))
        ])),
        resources.length ? h('div', { key: 'scope', className: 'rtp-scope' }, t('登记时长合并重叠区间，不代表硬件占用。')) : null
      ])
    }

    const PANEL_CSS = `
.rtp-root{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:15px;line-height:1.5;-webkit-font-smoothing:antialiased;container-name:rtp;container-type:inline-size}
.rtp-root *{box-sizing:border-box}
.rtp-root ::-webkit-scrollbar{width:8px;height:8px}
.rtp-root ::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l3);border-radius:8px}
.rtp-header{position:relative;padding:16px 16px 13px;border-bottom:.5px solid var(--dsw-alias-border-l2);background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-bg-layer-1) 92%,transparent),transparent)}
.rtp-eyebrow{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;letter-spacing:.12em;color:var(--dsw-alias-label-tertiary);text-transform:uppercase}
.rtp-live{width:5px;height:5px;border-radius:50%;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 3px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.rtp-title{margin-top:0;font-size:18px;font-weight:600;line-height:1.4;letter-spacing:-.01em;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.rtp-section{margin:0 8px 10px;padding:8px 4px 7px;border:1px solid var(--dsw-alias-border-l2);border-radius:12px;background:var(--dsw-alias-bg-base)}
.rtp-duo{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin:0 8px 10px}
.rtp-duo>.rtp-section{margin:0;min-width:0;min-height:0}
/* The four main cards keep one fixed height whenever they are open; only
   their bodies scroll. Pairing into two columns is limited to a wide pane,
   not to the height rule. */
.rtp-section.rtp-fixed{display:flex;flex-direction:column;height:520px}
.rtp-section.rtp-fixed .rtp-secbody{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
.rtp-section.rtp-fixed .rtp-secbody>.rtp-items,.rtp-section.rtp-fixed .rtp-secbody>.rtp-exp,.rtp-section.rtp-fixed .rtp-secbody>.rtp-lit{flex:1 1 auto;min-height:0;max-height:none}
.rtp-section.rtp-fixed .rtp-secbody>.rtp-hint{flex:0 0 auto}
.rtp-section.rtp-fixed .rtp-secbody>.rtp-empty{flex:1 1 auto;display:flex;align-items:center;justify-content:center}
@container rtp (min-width:720px){
.rtp-duo.is-pair{grid-template-columns:repeat(2,minmax(0,1fr))}
}
.rtp-sechead{display:flex;align-items:center;gap:8px;margin-bottom:9px}
.rtp-sechead.is-foldable{cursor:pointer;margin:-3px -4px 9px;padding:3px 4px;border-radius:6px}
.rtp-sechead.is-foldable:hover{background:var(--dsw-alias-interactive-bg-hover)}
.rtp-sechead.is-foldable:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.rtp-secchev{flex:0 0 auto;color:var(--dsw-alias-label-tertiary)}
.rtp-secacts{display:contents}
/* Each of these lists is a scroll box nested in the panel's own scroller, so
   the wheel left over at their first or last row has to chain out to
   .rtp-root. That is why overscroll-behavior keeps its default auto value
   here: the contain value would swallow the leftover wheel and leave it dead
   over every card. */
.rtp-items,.rtp-exp,.rtp-lit{max-height:min(520px,62vh);overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent;padding-right:4px;margin-right:-4px}
.rtp-items::-webkit-scrollbar,.rtp-exp::-webkit-scrollbar,.rtp-lit::-webkit-scrollbar{width:8px}
.rtp-items::-webkit-scrollbar-thumb,.rtp-exp::-webkit-scrollbar-thumb,.rtp-lit::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2);border-radius:8px}
.rtp-items::-webkit-scrollbar-track,.rtp-exp::-webkit-scrollbar-track,.rtp-lit::-webkit-scrollbar-track{background:transparent}
.rtp-seclabel{font-size:13px;font-weight:600;letter-spacing:.08em;color:var(--dsw-alias-label-tertiary)}
.rtp-count{font-size:13px;line-height:1;padding:3px 6px;border-radius:999px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l1);font-variant-numeric:tabular-nums}
.rtp-grow{flex:1}
.rtp-ghost{height:27px;padding:0 8px;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:13.5px;cursor:pointer}
.rtp-ghost:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-at{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;border:.5px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;color:var(--dsw-alias-label-tertiary);font:inherit;font-size:12.5px;line-height:1;cursor:pointer}
.rtp-at:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent);color:var(--dsw-alias-brand-primary)}
.rtp-at:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent);outline-offset:1px}
.rtp-empty{padding:18px 12px;border:.5px dashed var(--dsw-alias-border-l2);border-radius:10px;text-align:center;font-size:14px;line-height:1.6;color:var(--dsw-alias-label-tertiary);background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 60%,transparent)}
.rtp-row{display:flex;align-items:flex-start;gap:9px;padding:9px 10px;margin:0 0 6px;border-radius:10px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);cursor:pointer}
.rtp-row:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.rtp-dot{flex:0 0 auto;width:6px;height:6px;margin-top:7px;border-radius:50%}
.rtp-rowmain{min-width:0;flex:1}
.rtp-rowtitle{display:flex;align-items:flex-start;gap:8px;font-size:15px;line-height:1.35;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rtp-rowtitletext{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rtp-rowtitle > .rtp-chip,.rtp-rowtitle > .rtp-rowdecide{flex:0 0 auto;margin-top:1px;display:inline-flex;align-items:center;gap:5px}
.rtp-id{flex:0 0 auto;font-size:13px;color:var(--dsw-alias-label-tertiary);font-family:var(--dsw-font-family-mono);letter-spacing:.02em}
.rtp-rowmeta{margin-top:3px;font-size:13.5px;line-height:1.45;color:var(--dsw-alias-label-tertiary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rtp-row.open > .rtp-rowmain > .rtp-rowtitle{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
.rtp-row.open > .rtp-rowmain > .rtp-rowtitle > .rtp-rowtitletext{white-space:normal;overflow:visible;overflow-wrap:anywhere}
.rtp-row.open{flex-wrap:wrap}
.rtp-row.open > .rtp-rowmain > .rtp-rowmeta{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
.rtp-subrow.open > .rtp-rowmain > .rtp-rowtitle{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
.rtp-subrow.open > .rtp-rowmain > .rtp-rowtitle > .rtp-rowtitletext{white-space:normal;overflow:visible;overflow-wrap:anywhere}
.rtp-subrow.open > .rtp-rowmain > .rtp-rowmeta{white-space:normal;overflow:visible;text-overflow:clip;overflow-wrap:anywhere}
.rtp-subitems{flex:0 0 auto;width:calc(100% - 15px);margin:6px 0 2px 15px;display:flex;flex-direction:column;gap:6px;max-height:min(320px,40vh);overflow-y:auto;overflow-x:hidden;scrollbar-width:thin;scrollbar-color:var(--dsw-alias-border-l2) transparent}
.rtp-subrow{flex:0 0 auto;display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border-radius:8px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-2);cursor:pointer}
.rtp-subrow:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.rtp-subrow.open{flex-wrap:wrap;background:var(--dsw-alias-bg-layer-1)}
.rtp-rowend{display:flex;align-items:center;gap:6px;flex:0 0 auto}
.rtp-subrow .rtp-rowtitle{font-size:15px;line-height:1.4}
.rtp-subrow .rtp-rowmeta{font-size:13px;margin-top:2px}
.rtp-itemextra{margin-top:5px;font-size:13px;line-height:1.5;color:var(--dsw-alias-label-secondary);white-space:normal;overflow-wrap:anywhere}
.rtp-ready-row{display:flex;flex-wrap:wrap;gap:5px;margin:0 0 3px}
.rtp-ready{display:inline-flex;align-items:center;height:21px;padding:0 8px;border-radius:6px;border:.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-tertiary);font-size:12.5px;line-height:1;white-space:nowrap}
.rtp-ready.is-ok{color:var(--dsw-alias-state-success-primary);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 28%,transparent);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 9%,transparent)}
.rtp-row.open>.rtp-rowextra{flex:0 0 100%;width:100%;min-width:0;margin-top:-3px;padding-left:15px}
.rtp-pipeline{margin-bottom:8px;padding:0 10px;border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:13.5px;line-height:1.55;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums;overflow-wrap:anywhere;user-select:text}
.rtp-pipeline summary{cursor:pointer;padding:6px 0;color:var(--dsw-alias-label-primary)}
.rtp-pipeline summary:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary)}
.rtp-pipeline>summary span{display:inline-block;margin-left:12px;color:var(--dsw-alias-label-secondary)}
.rtp-pipeline>summary .rtp-warning,.rtp-blocker summary{color:var(--dsw-alias-state-warn-primary)}
.rtp-pipeline strong{color:var(--dsw-alias-label-primary)}
.rtp-resource{padding:8px 0;border-top:1px solid var(--dsw-alias-border-l1)}
.rtp-blocker{border-left:2px solid var(--dsw-alias-state-warn-primary);padding-left:8px;margin:6px 0}
.rtp-blocker summary{padding:2px 0}
.rtp-scope{padding-bottom:8px;font-size:12px}
.rtp-itemlinks{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:7px;font-size:12.5px;color:var(--dsw-alias-label-tertiary)}
.rtp-itemlinkslabel{flex:0 0 auto}
.rtp-archlink{display:inline-flex;align-items:center;max-width:210px;height:23px;padding:0 8px;border:.5px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:inherit;font-size:12.5px;line-height:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.rtp-archlink:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.rtp-files{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:8px}
.rtp-fileslabel{font-size:12.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary)}
.rtp-file{display:inline-flex;align-items:center;max-width:100%;height:24px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.rtp-file:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.rtp-file.missing{opacity:.55;cursor:default}
.rtp-chip{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:5px;font-size:13px;font-weight:500;line-height:1;background:var(--dsw-alias-bg-layer-2);border:.5px solid var(--dsw-alias-border-l1)}
.rtp-teamgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:7px}
.rtp-mem{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:4px 7px;min-width:0;padding:8px 9px;border-radius:9px;background:var(--dsw-alias-bg-layer-1);border:.5px solid var(--dsw-alias-border-l1)}
.rtp-archgroups{display:flex;flex-direction:column;gap:7px;margin-bottom:8px;max-width:100%}
.rtp-arch-actions,.rtp-arch-actions label,.rtp-arch-restore{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;color:var(--dsw-alias-label-secondary)}
.rtp-arch-actions{flex-wrap:wrap;justify-content:flex-end}
.rtp-arch-actions label{cursor:pointer;white-space:nowrap}
.rtp-arch-actions input{margin:0;accent-color:var(--dsw-alias-brand-primary)}
.rtp-arch-history{max-height:150px;overflow-y:auto}
.rtp-arch-restore .rtp-toggle{flex:none}
.rtp-archgroup{display:grid;grid-template-columns:minmax(50px,76px) minmax(0,1fr);align-items:start;column-gap:8px;min-width:0;padding:6px 8px;border:1px solid var(--dsw-alias-border-l1);border-radius:9px;background:var(--dsw-alias-bg-layer-1)}
.rtp-archgroupname{align-self:stretch;display:flex;align-items:center;justify-content:center;min-width:0;padding:1px 6px 1px 2px;border-right:.5px solid var(--dsw-alias-border-l1);font-size:12.5px;line-height:1.45;font-weight:550;color:var(--dsw-alias-label-secondary);text-align:center}
.rtp-archgroupname-text{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rtp-archgroupchips{display:flex;flex-wrap:wrap;align-content:flex-start;gap:6px;min-width:0;padding:0}
.rtp-hint{margin:2px 0 5px;font-size:12.5px;line-height:1.4;color:var(--dsw-alias-state-warn-primary)}
.rtp-architem{display:inline-flex;align-items:center;flex:0 1 auto;min-width:0;max-width:236px;height:26px;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;background:transparent;overflow:hidden}
.rtp-architem:hover{border-color:var(--dsw-alias-border-l2)}
.rtp-architem.on{border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 45%,transparent);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 14%,transparent)}
.rtp-arch{display:inline-flex;align-items:center;gap:6px;flex:1 1 auto;min-width:0;max-width:none;height:24px;padding:0 8px 0 11px;border:0;border-radius:0;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:13px;cursor:pointer;white-space:nowrap;overflow:hidden}
.rtp-arch-t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rtp-arch:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-arch:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent);outline-offset:-2px}
.rtp-arch.on{color:var(--dsw-alias-label-primary)}
.rtp-archarchive{display:grid;place-items:center;flex:0 0 auto;width:25px;height:24px;padding:0;border:0;border-left:.5px solid var(--dsw-alias-border-l1);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}
.rtp-archarchive:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-archarchive:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent);outline-offset:-1px}
.rtp-root{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.rtp-root textarea,.rtp-root input,.rtp-id,.rtp-rowtitle,.rtp-rowmeta,.rtp-rowmain,.rtp-rowextra,.rtp-annot,.rtp-empty{-webkit-user-select:text;user-select:text}
.rtp-mem:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.rtp-mem.is-lead{background:linear-gradient(180deg,var(--dsw-alias-bg-layer-2),var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 34%,transparent)}
.rtp-mem.is-lead .rtp-avatar{color:var(--dsw-alias-brand-primary);border-color:color-mix(in srgb,var(--dsw-alias-brand-primary) 40%,transparent)}
.rtp-mem.is-lead .rtp-avatar.is-on{border-color:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-success-primary) 16%,transparent)}
.rtp-avatar{position:relative;flex:0 0 auto;display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:8px;font-size:12.5px;font-weight:600;text-transform:uppercase;background:var(--dsw-alias-bg-layer-3);border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.rtp-avatar.is-on{border-color:var(--dsw-alias-state-success-primary);color:var(--dsw-alias-label-primary)}
.rtp-pulse{position:absolute;right:-2px;bottom:-2px;width:8px;height:8px;border-radius:50%;background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 0 var(--dsw-alias-state-success-primary);animation:rtp-pulse 1.6s ease-out infinite}
@keyframes rtp-pulse{0%{box-shadow:0 0 0 0 rgba(74,222,128,.5)}70%{box-shadow:0 0 0 5px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}
@media (prefers-reduced-motion: reduce){.rtp-pulse{animation:none}}
.rtp-membody{min-width:0;flex:1}
.rtp-memname{display:flex;align-items:center;gap:5px;min-width:0;margin-top:3px}
.rtp-membername{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rtp-rolechip{flex:0 0 auto;display:inline-flex;align-items:center;height:17px;padding:0 5px;border-radius:4px;font-size:11.5px;font-weight:500;background:var(--dsw-alias-bg-layer-3);border:.5px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-tertiary)}
.rtp-memmeta{display:flex;align-items:center;gap:5px;margin-top:3px;min-width:0;font-size:12px;color:var(--dsw-alias-label-tertiary)}
.rtp-memitem{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rtp-tip{position:absolute;z-index:80;width:244px;max-width:calc(100% - 16px);padding:8px 10px;border-radius:9px;background:var(--dsw-alias-bg-layer-3);border:.5px solid var(--dsw-alias-border-l2);box-shadow:var(--dsw-shadow-lv2);font-size:12px;line-height:1.55;color:var(--dsw-alias-label-secondary);pointer-events:none;animation:rtp-tip-in .12s ease-out}
.rtp-tiparrow{position:absolute;top:-5px;width:9px;height:9px;transform:rotate(45deg);background:var(--dsw-alias-bg-layer-3);border-left:.5px solid var(--dsw-alias-border-l2);border-top:.5px solid var(--dsw-alias-border-l2)}
.rtp-tipbody{position:relative}
.rtp-tipbadges{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:5px}
.rtp-tipbadge{display:inline-flex;box-sizing:border-box;align-items:center;height:17px;padding:0 6px;border:1px solid;border-radius:5px;background:var(--dsw-alias-bg-layer-2);font-size:10.5px;font-weight:500;line-height:14px;color:var(--dsw-alias-label-primary);white-space:nowrap}
@keyframes rtp-tip-in{from{opacity:0;transform:translateY(-3px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.rtp-tip{animation:none}}
.rtp-tiptitle{margin-bottom:3px;font-size:12.5px;font-weight:600;color:var(--dsw-alias-label-primary)}
.rtp-tipline{white-space:normal;overflow-wrap:anywhere}
.rtp-membertip{box-sizing:border-box;padding:10px 12px;overflow-wrap:anywhere}
.rtp-membertip .rtp-tiptitle{font-size:14px;margin-bottom:6px}
.rtp-membertip .rtp-tipline:nth-child(2){color:var(--dsw-alias-label-primary);font-size:13px;font-weight:500}
.rtp-membertip .rtp-tipline:nth-child(n+4){margin-top:6px}
.rtp-membertip .rtp-tipline:last-child{margin-top:8px;padding-top:6px;border-top:1px solid var(--dsw-alias-border-l1)}
.rtp-mem:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.rtp-pill{flex:0 0 auto;display:inline-flex;align-items:center;gap:4px;height:19px;padding:0 7px;border-radius:999px;font-size:11.5px;font-weight:500;border:.5px solid transparent}
.rtp-idle{flex:0 0 auto;width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-border-l3);margin-right:3px}
.rtp-idle.on{background:var(--dsw-alias-state-success-primary);box-shadow:0 0 0 2px color-mix(in srgb,var(--dsw-alias-state-success-primary) 18%,transparent)}
.rtp-pill.on{color:var(--dsw-alias-state-success-primary);background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 30%,transparent)}
.rtp-pill.off{color:var(--dsw-alias-label-tertiary);background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l1)}
.rtp-pill.warn{color:var(--dsw-alias-state-warn-primary);background:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-warn-primary) 30%,transparent)}
.rtp-pill.err{color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 12%,transparent);border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 30%,transparent)}
.rtp-seeds{display:inline-flex;gap:3px;align-items:center;vertical-align:middle}
    .rtp-tag{padding:1px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2);border:1px solid var(--dsw-alias-border-l1)}
 .rtp-tag.warn{color:var(--dsw-alias-state-warn);border-color:color-mix(in srgb,var(--dsw-alias-state-warn) 35%,transparent)}
 .rtp-toggle{height:22px;padding:0 9px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2);background:transparent;color:var(--dsw-alias-label-secondary);font-size:12px;cursor:pointer}
 .rtp-toggle:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-sel{height:24px;border-radius:6px;background:var(--dsw-alias-bg-layer-2);color:var(--dsw-alias-label-secondary);border:.5px solid var(--dsw-alias-border-l1);font:inherit;font-size:12.5px;padding:0 4px;outline:none;cursor:pointer}
.rtp-sel:hover{border-color:var(--dsw-alias-border-l2);color:var(--dsw-alias-label-primary)}
.rtp-mini{height:24px;padding:0 9px;border-radius:6px;font:inherit;font-size:12.5px;line-height:1;cursor:pointer;background:transparent;border:.5px solid var(--dsw-alias-border-l2);color:var(--dsw-alias-label-secondary)}
.rtp-mini:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-mini.ok{border-color:color-mix(in srgb,var(--dsw-alias-state-success-primary) 45%,transparent);color:var(--dsw-alias-state-success-primary)}
.rtp-mini.no{border-color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 45%,transparent);color:var(--dsw-alias-state-error-primary)}
.rtp-approval{font-size:12.5px;color:var(--dsw-alias-label-tertiary);margin-left:2px}
.rtp-seed{width:7px;height:7px;border-radius:2px;background:var(--dsw-alias-border-l3)}
.rtp-seed.on{background:var(--dsw-alias-brand-primary)}
.rtp-canvas{position:relative;margin-top:8px;border:.5px solid var(--dsw-alias-border-l2);border-radius:10px;overflow:hidden;background:var(--dsw-alias-bg-layer-1)}
.rtp-canvas-flow{height:320px;padding:0}
.rtp-canvas-flow .rtp-flow{height:100%}
.rtp-arch-resize{display:flex;align-items:center;justify-content:center;height:16px;margin:-3px 0 0;border-radius:0 0 10px 10px;cursor:ns-resize;outline:none;touch-action:none;color:var(--dsw-alias-label-tertiary)}
.rtp-arch-resize::before{content:'';width:46px;height:3px;border-radius:999px;background:var(--dsw-alias-border-l3);opacity:.6;transition:opacity .12s ease,background .12s ease}
.rtp-arch-resize:hover::before{opacity:1;background:var(--dsw-alias-label-tertiary)}
.rtp-arch-resize.is-dragging::before{opacity:1;background:var(--dsw-alias-brand-primary)}
.rtp-arch-resize:focus-visible{outline:2px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 55%,transparent);outline-offset:-2px}
.rtp-flow-state{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;height:320px;padding:0 20px;text-align:center}
.rtp-flow-state-title{font-size:13.5px;font-weight:600;color:var(--dsw-alias-label-secondary)}
.rtp-flow-state-text{max-width:100%;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.rtp-canvas,.rtp-canvas *{user-select:none;-webkit-user-select:none}
.rtp-tools{position:absolute;top:8px;right:8px;display:flex;gap:2px;padding:2px;border-radius:7px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 82%,transparent);border:.5px solid var(--dsw-alias-border-l2);backdrop-filter:blur(6px)}
.rtp-tools button{width:27px;height:27px;border:0;border-radius:5px;background:transparent;color:var(--dsw-alias-label-secondary);font:inherit;font-size:16px;line-height:1;cursor:pointer}
.rtp-tools button:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-annot{margin-top:8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:13.5px;color:var(--dsw-alias-label-tertiary)}
.rtp-pill{display:inline-flex;align-items:center;gap:4px;height:23px;padding:0 7px;border-radius:6px;font-size:13px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border:.5px solid color-mix(in srgb,var(--dsw-alias-brand-primary) 32%,transparent);color:var(--dsw-alias-brand-primary)}
.rtp-primary{height:29px;padding:0 12px;border:0;border-radius:7px;background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground);font:inherit;font-size:14px;font-weight:500;cursor:pointer}
.rtp-primary:disabled{opacity:.45;cursor:default}
.rtp-error{margin:10px 16px 0;padding:8px 10px;border-radius:8px;font-size:14px;color:var(--dsw-alias-state-error-primary);background:color-mix(in srgb,var(--dsw-alias-state-error-primary) 8%,transparent);border:.5px solid color-mix(in srgb,var(--dsw-alias-state-error-primary) 28%,transparent)}
.rtp-reload{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px}
.rtp-reload>span{flex:1 1 16em;overflow-wrap:anywhere}
.rtp-reload>button{margin-left:auto;white-space:nowrap}
.rtp-reload>button:focus-visible{outline:2px solid currentColor;outline-offset:2px}
.rtp-litgroup{margin:0 0 6px;padding:9px 10px;border:.5px solid var(--dsw-alias-border-l1);border-radius:10px;background:var(--dsw-alias-bg-layer-1)}
.rtp-litcat{display:flex;align-items:center;gap:6px;margin:0 -4px;padding:3px 4px;border-radius:6px;font-size:12.5px;font-weight:600;letter-spacing:.02em;color:var(--dsw-alias-label-secondary);cursor:pointer}
.rtp-litcat:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}
.rtp-litcat:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:1px}
.rtp-litcatlabel{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rtp-litcat .rtp-count{flex:0 0 auto;font-size:12px;padding:2px 6px;font-weight:500;letter-spacing:0}
.rtp-lititems{display:flex;flex-direction:column;gap:6px;width:calc(100% - 15px);margin:6px 0 2px 15px}
.rtp-litgroup .rtp-row{margin:0;padding:7px 9px;border-radius:8px;background:var(--dsw-alias-bg-layer-2)}
.rtp-litgroup .rtp-row:hover{background:var(--dsw-alias-interactive-bg-hover);border-color:var(--dsw-alias-border-l2)}
.rtp-litgroup .rtp-row.open{background:var(--dsw-alias-bg-layer-1)}
.rtp-litnone{padding:2px 2px 4px;font-size:13px;color:var(--dsw-alias-label-tertiary)}
.rtp-litrow{align-items:center;cursor:pointer}
.rtp-litact{display:flex;gap:4px;flex:none}
.rtp-litact .rtp-ghost{height:24px;padding:0 6px;font-size:12.5px}
.rtp-litnote{margin-top:6px;font-size:13.5px;line-height:1.6;color:var(--dsw-alias-label-secondary);white-space:pre-wrap;overflow-wrap:anywhere}
.rtp-actrow{display:flex;align-items:flex-start;gap:8px;padding:7px 2px;border-bottom:.5px solid var(--dsw-alias-border-l1)}
.rtp-actrow:last-child{border-bottom:0}
.rtp-actdot{flex:0 0 auto;width:6px;height:6px;margin-top:6px;border-radius:50%}
.rtp-actmain{flex:1 1 auto;min-width:0}
.rtp-acttext{font-size:13.5px;line-height:1.45;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere}
.rtp-actmeta{margin-top:2px;font-size:12.5px;line-height:1.4;color:var(--dsw-alias-label-tertiary);overflow-wrap:anywhere}
.rtp-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:64px;z-index:60;padding:7px 12px;border-radius:8px;font-size:14px;background:var(--dsw-alias-bg-layer-3);color:var(--dsw-alias-label-primary);border:.5px solid var(--dsw-alias-border-l2);box-shadow:var(--dsw-shadow-lv2)}
.rtp-skel{height:10px;border-radius:5px;background:linear-gradient(90deg,var(--dsw-alias-bg-layer-2) 25%,var(--dsw-alias-bg-layer-3) 37%,var(--dsw-alias-bg-layer-2) 63%);background-size:400% 100%;animation:rtp-shine 1.2s ease-in-out infinite}
@keyframes rtp-shine{0%{background-position:100% 0}100%{background-position:0 0}}
`

    function ensurePanelStyles() {
      if (typeof document === 'undefined') return
      if (document.getElementById('rtp-panel-style') !== null) return
      const style = document.createElement('style')
      style.id = 'rtp-panel-style'
      style.textContent = PANEL_CSS
      document.head.appendChild(style)
    }

    function seedDots(seeds) {
      const match = /^(\d+)\s*\/\s*(\d+)$/.exec(String(seeds ?? ''))
      if (match === null) return null
      const done = Math.min(Number(match[1]), Number(match[2]))
      const total = Math.min(Number(match[2]), 12)
      return Array.from({ length: total }, (_, index) =>
        h('span', { key: `s${index}`, className: index < done ? 'rtp-seed on' : 'rtp-seed' }))
    }

    function PanelIcon(props) {
      const size = props && props.size ? props.size : 15
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
        style: { display: 'inline-block', verticalAlign: 'middle', flex: '0 0 auto' }
      }, [
        h('rect', { key: 'r', x: 2.1, y: 3.1, width: 11.8, height: 9.8, rx: 2, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { key: 'd', d: 'M6.2 3.4v9.2', stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { key: 'l1', d: 'M8.3 6.3h4.6', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
        h('path', { key: 'l2', d: 'M8.3 9.1h3.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' })
      ])
    }

    function ArchiveIcon(props) {
      const size = props && props.size ? props.size : 14
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 16 16',
        fill: 'none',
        'aria-hidden': 'true',
        style: { display: 'inline-block', verticalAlign: 'middle', flex: '0 0 auto' }
      }, [
        h('rect', { key: 'box', x: 2.2, y: 2.7, width: 11.6, height: 11, rx: 2.5, stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { key: 'lid', d: 'M2.7 6.3h10.6', stroke: 'currentColor', strokeWidth: 1.3 }),
        h('path', { key: 'minus', d: 'M6.5 9.9h3', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' })
      ])
    }

    function Section(props) {
      const collapsible = typeof props.onToggle === 'function'
      const collapsed = props.collapsed === true
      const head = {
        key: 'head',
        className: collapsible ? 'rtp-sechead is-foldable' : 'rtp-sechead'
      }
      if (collapsible) {
        head.role = 'button'
        head.tabIndex = 0
        head['aria-expanded'] = collapsed ? 'false' : 'true'
        head.title = collapsed ? t('展开') : t('收起')
        head.onClick = () => props.onToggle()
        head.onKeyDown = (event) => {
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          props.onToggle()
        }
      }
      const fixed = props.fixedHeight === true && !collapsed
      return h('section', { className: fixed ? 'rtp-section rtp-fixed' : 'rtp-section', id: props.id }, [
        h('div', head, [
          collapsible
            ? h('svg', {
                key: 'chev',
                className: collapsed ? 'rtp-secchev is-collapsed' : 'rtp-secchev',
                width: 10,
                height: 10,
                viewBox: '0 0 10 10',
                'aria-hidden': 'true'
              }, [
                h('path', {
                  key: 'p',
                  d: collapsed ? 'M4 2.5 L6.7 5 L4 7.5' : 'M2.5 4 L5 6.7 L7.5 4',
                  fill: 'none',
                  stroke: 'currentColor',
                  strokeWidth: 1.4,
                  strokeLinecap: 'round',
                  strokeLinejoin: 'round'
                })
              ])
            : null,
          h('span', { key: 'label', className: 'rtp-seclabel' }, props.title),
          props.count === undefined || props.count === 0
            ? null
            : h('span', { key: 'count', className: 'rtp-count' }, props.count),
          h('span', { key: 'grow', className: 'rtp-grow' }),
          props.action === undefined
            ? null
            : h('span', {
                key: 'acts',
                className: 'rtp-secacts',
                onClick: (event) => event.stopPropagation(),
                onKeyDown: (event) => event.stopPropagation()
              }, [props.action])
        ]),
        collapsed ? null : h('div', { key: 'body', className: 'rtp-secbody' }, props.children)
      ])
    }

    const KIND_ACCENTS = {
      input: 'var(--dsw-alias-state-success-primary)',
      module: 'var(--dsw-alias-brand-primary)',
      output: 'var(--dsw-alias-state-warn-primary)',
      data: 'var(--dsw-alias-state-business-primary)',
      loss: 'var(--dsw-alias-state-error-primary)',
      note: 'var(--dsw-alias-label-tertiary)'
    }

    /* One shared empty array keeps the flow's props identical when no node is
       selected; a fresh [] on every render would defeat the flow memo below. */
    const EMPTY_SELECTION = []

    /* React Flow is the only drawing dependency and is not needed until the
       user opens a card, so it lives in a package-local lazy chunk. The chunk
       is committed because this repository has no build step. The host lays
       out legacy cards before they reach this component. */
    /* The host keys the lazy chunk URL on this file's metadata. Editing the
       chunk alone keeps the old revision and the old bytes, so every chunk
       change must touch this file as well. */
     let archFlowPromise = null

    function loadArchFlow() {
      if (archFlowPromise !== null) return archFlowPromise
      const load = typeof require?.async === 'function'
        ? require.async('./client.archflow.js')
        : Promise.reject(new Error('当前客户端不支持懒加载图形组件'))
      archFlowPromise = load.then((module) => {
        const Flow = module?.ArchitectureFlow || module?.default
        if (typeof Flow !== 'function') throw new Error('图形组件没有导出 ArchitectureFlow')
        return Flow
      }).catch((error) => {
        archFlowPromise = null
        throw error
      })
      return archFlowPromise
    }

    // Memoized so tooltip-only state changes do not rebuild the flow child.
    // The child also re-fits whenever its box changes, so expanding the
    // section or switching cards shows the whole graph at the best scale.
    // Percentage padding is required here: a bare number is treated as px.
    // Middle-button panning is guarded against the browser's auto-scroll.
    // The wheel must not zoom the card: the toolbar buttons are the only zoom
    // control, and a plain wheel scrolls the whole panel instead.
    // A narrow canvas fits the same card at a smaller scale, which used to
    // shrink the connectors to a sub-pixel, 12%-ink hairline: the nodes stayed
    // readable and the lines between them read as missing. The chunk floors
    // the stroke and the arrow against the current zoom.
    // Bumping this file refreshes the lazy chunk URL revision.
    // The chunk also carries the canvas CSS that keeps the edge layer out of
    // the mobile shell's blanket svg max-width, so a chunk edit without a bump
    // would keep serving a canvas whose connectors never render.
    const ArchitectureCanvas = React.memo(function ArchitectureCanvas(props) {
      const [Flow, setFlow] = React.useState(null)
      const [error, setError] = React.useState('')
      React.useEffect(() => {
        let cancelled = false
        loadArchFlow()
          .then((component) => {
            if (!cancelled) setFlow(() => component)
          })
          .catch((failure) => {
            if (!cancelled) setError(String(failure?.message || failure))
          })
        return () => { cancelled = true }
      }, [])
      /* The panel re-reads its state every five seconds and builds fresh objects
         each time, so the card arrives as a new reference even when nothing in
         it changed. Key it on id and version and hold the old object while that
         key stands: without this the whole flow subtree rebuilt on every poll,
         and a pointer resting on a node saw its hover card blink. */
      const cardKey = props.card === null || props.card === undefined
        ? ''
        : `${props.card.id}:${Number(props.card.version) || 0}`
      const card = React.useMemo(() => props.card, [cardKey])
      const nodes = React.useMemo(() => (Array.isArray(card?.nodes) ? card.nodes : []).map((node) => {
        const sized = sizeNode(node)
        return {
          ...sized,
          description: String(node.description ?? ''),
          hoverDescription: tipText(node.description)
        }
      }), [card])
      /* The caller rebuilds its closures on every render; the flow only needs
         the current one when it calls back, so hand it stable wrappers and read
         the live props at call time. That keeps the element below identical
         across a poll and lets React skip the subtree outright. */
      const latest = React.useRef(props)
      latest.current = props
      const handlers = React.useMemo(() => ({
        onToggle: (id) => latest.current.onToggle(id),
        onNodeHover: (event, lines, badges) => latest.current.onNodeHover(event, lines, badges),
        onNodeHoverEnd: () => latest.current.onNodeHoverEnd(),
        onMarquee: (ids) => latest.current.onMarquee(ids),
        onClear: () => latest.current.onClear()
      }), [])
      /* Every hook above this line runs on every render: the early returns below
         must stay after the last hook, or React sees a different hook count once
         the lazy chunk arrives and replaces the panel with its error boundary. */
      const selected = Array.isArray(props.selected) ? props.selected : EMPTY_SELECTION
      /* The panel already clamps the stored value; clamp once more here so a
         stale or hand-edited preference cannot draw an unusable canvas. */
      const requestedHeight = Number(props.height)
      const height = Number.isFinite(requestedHeight) ? Math.max(180, Math.min(1000, Math.round(requestedHeight))) : 320
      /* `copy` is the locale tick: a language change has to rebuild the labels
         baked into the nodes, so it is the one input that may break the memo. */
      const flow = React.useMemo(() => (Flow === null ? null : h(Flow, {
        key: cardKey,
        card,
        nodes,
        selected,
        ...handlers,
        kindLabel: (kind) => t(KIND_LABELS[kind] || kind || '模块'),
        accent: (kind) => KIND_ACCENTS[kind] || KIND_ACCENTS.module
      })), [Flow, cardKey, card, nodes, selected, handlers, props.copy])
      if (error !== '') {
        return h('div', { className: 'rtp-canvas rtp-flow-state', style: { height: `${height}px` } }, [
          h('div', { key: 'title', className: 'rtp-flow-state-title' }, t('架构图组件加载失败')),
          h('div', { key: 'body', className: 'rtp-flow-state-text' }, error)
        ])
      }
      if (Flow === null) {
        return h('div', { className: 'rtp-canvas rtp-flow-state', style: { height: `${height}px` } }, [
          h('div', { key: 'title', className: 'rtp-flow-state-title' }, t('正在加载图形组件')),
          h('div', { key: 'body', className: 'rtp-flow-state-text' }, t('画布会在组件就绪后出现'))
        ])
      }
      return h('div', { className: 'rtp-canvas rtp-canvas-flow', style: { height: `${height}px` } }, flow)
    })

    let pluginCtx = null

    /* Folded sections are a local display preference: they survive a reload and
     * never travel through the project store. */
    const FOLDED_KEY = 'dsh-research-team-panel:folded-v1'
    const FOLDED_SECTIONS = ['team', 'arch', 'cards', 'runs', 'literature', 'activity']
    /* Literature categories fold independently; only the open ids are stored. */
    const LIT_OPEN_KEY = 'dsh-research-team-panel:lit-open-v1'
    const CATEGORY_ID_LIMIT = 60

    function readFolded() {
      try {
        const store = typeof window === 'undefined' ? null : window.localStorage
        if (store === null || store === undefined) return {}
        const parsed = JSON.parse(store.getItem(FOLDED_KEY) || '{}')
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
        const folded = {}
        for (const name of FOLDED_SECTIONS) {
          if (parsed[name] === true) folded[name] = true
        }
        return folded
      } catch (error) {
        return {}
      }
    }

    /* Set as soon as this page writes a fold, so a slow poll cannot adopt an
     * older host value over the click the user just made. */
    let foldedSent = false

    function writeFolded(folded) {
      try {
        const store = typeof window === 'undefined' ? null : window.localStorage
        if (store === null || store === undefined) return
        const kept = {}
        for (const name of FOLDED_SECTIONS) {
          if (folded[name] === true) kept[name] = true
        }
        store.setItem(FOLDED_KEY, JSON.stringify(kept))
      } catch (error) {
        /* a browser that refuses storage still keeps the fold for this page */
      }
    }

    /* The architecture canvas height is a local display preference, kept per
     * card: a tall diagram must not stretch every other card in the panel. */
    const ARCH_HEIGHT_KEY = 'dsh-research-team-panel:arch-height-v1'
    const ARCH_HEIGHT_DEFAULT = 320
    const ARCH_HEIGHT_MIN = 180
    const ARCH_HEIGHT_MAX = 1000

    function clampArchHeight(value) {
      const height = Number(value)
      if (!Number.isFinite(height)) return ARCH_HEIGHT_DEFAULT
      return Math.max(ARCH_HEIGHT_MIN, Math.min(ARCH_HEIGHT_MAX, Math.round(height)))
    }

    function readArchHeights() {
      try {
        const store = typeof window === 'undefined' ? null : window.localStorage
        if (store === null || store === undefined) return {}
        const parsed = JSON.parse(store.getItem(ARCH_HEIGHT_KEY) || '{}')
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
        const heights = {}
        for (const id of Object.keys(parsed).slice(0, 80)) {
          const key = String(id).trim()
          if (key === '' || key.length > 80 || key === '__proto__') continue
          if (typeof parsed[id] !== 'number') continue
          heights[key] = clampArchHeight(parsed[id])
        }
        return heights
      } catch (error) {
        return {}
      }
    }

    function writeArchHeights(heights) {
      try {
        const store = typeof window === 'undefined' ? null : window.localStorage
        if (store === null || store === undefined) return
        const kept = {}
        for (const id of Object.keys(heights).slice(0, 80)) {
          const key = String(id).trim()
          if (key === '' || key.length > 80 || key === '__proto__') continue
          if (typeof heights[id] !== 'number') continue
          kept[key] = clampArchHeight(heights[id])
        }
        store.setItem(ARCH_HEIGHT_KEY, JSON.stringify(kept))
      } catch (error) {
        /* a browser that refuses storage still keeps the height for this page */
      }
    }

    function readLitOpen() {
      try {
        const store = typeof window === 'undefined' ? null : window.localStorage
        if (store === null || store === undefined) return {}
        const parsed = JSON.parse(store.getItem(LIT_OPEN_KEY) || '{}')
        if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
        const open = {}
        for (const id of Object.keys(parsed)) {
          if (parsed[id] !== true) continue
          const key = String(id).trim()
          if (key === '' || key.length > CATEGORY_ID_LIMIT || key === '__proto__') continue
          open[key] = true
        }
        return open
      } catch (error) {
        return {}
      }
    }

    /* Set as soon as this page opens or folds a category, so the next poll
     * cannot adopt an older host value over the click the user just made. */
    let litSent = false

    function writeLitOpen(open) {
      try {
        const store = typeof window === 'undefined' ? null : window.localStorage
        if (store === null || store === undefined) return
        const kept = {}
        for (const id of Object.keys(open)) {
          if (open[id] === true) kept[id] = true
        }
        store.setItem(LIT_OPEN_KEY, JSON.stringify(kept))
      } catch (error) {
        /* a browser that refuses storage still keeps the state for this page */
      }
    }

    function sameOpen(a, b) {
      const left = Object.keys(a || {}).filter((id) => a[id] === true)
      const right = Object.keys(b || {}).filter((id) => b[id] === true)
      return left.length === right.length && left.every((id) => b[id] === true)
    }

    async function postPanelUi(sessionId, folded, literatureOpen) {
      try {
        await fetch(PANEL_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ op: 'fold', folded, literatureOpen, sessionId })
        })
      } catch (error) {
        /* the host copy catches up on the next toggle; the page already folded */
      }
    }

    /* The tooltip has to size itself before the card is drawn, so estimate its
       height from the line count rather than reading the DOM first. */
    function estimateTipHeight(lines, width) {
      const inner = Math.max(40, width - 20)
      const unitsOf = (text) => {
        let units = 0
        for (const ch of String(text)) units += /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 2 : 1
        return units
      }
      const perLine = Math.max(10, inner / 6.4)
      let linesCount = 0
      lines.forEach((line) => { linesCount += Math.max(1, Math.ceil(unitsOf(line) / perLine)) })
      return 16 + 18 + linesCount * 18.6 + 4
    }

    function focusComposer() {
      if (typeof document === 'undefined') return
      const card = document.querySelector('[data-composer-card]')
      const box = card === null ? null : card.querySelector('[contenteditable="true"], textarea')
      if (box !== null) box.focus()
    }

    function ResearchPanel(props) {
      const sessionId = props.sessionId
      /* The store pushes a locale change; the state bump re-renders the copy. */
      const [, localeTick] = React.useState(0)
      React.useEffect(() => subscribe(() => localeTick((value) => value + 1)), [])
      const [state, setState] = React.useState(null)
      const [ignoredReload, setIgnoredReload] = React.useState(null)
      const [error, setError] = React.useState('')
      const [selectedCard, setSelectedCard] = React.useState('')
      const [selectedNodes, setSelectedNodes] = React.useState([])
      const [busy, setBusy] = React.useState(false)
      const [toast, setToast] = React.useState('')
      const [hover, setHover] = React.useState(null)
      const tipRef = React.useRef(null)
      /* Overlapping polls can settle out of order: the five-second timer starts
         the next read even when the previous one is still waiting on the
         roster. Apply only the newest answer, or an older empty roster can
         replace a fresh one and blank the team grid for a moment. */
      const loadSeq = React.useRef(0)
      const [showFinished, setShowFinished] = React.useState(false)
      const [showFinishedRuns, setShowFinishedRuns] = React.useState(false)
      const [showArchivedArch, setShowArchivedArch] = React.useState(false)
      const [folded, setFolded] = React.useState(readFolded)
      const [litOpen, setLitOpen] = React.useState(readLitOpen)
      const [archHeights, setArchHeights] = React.useState(readArchHeights)
      const [archResizing, setArchResizing] = React.useState(false)
      const archHeightsRef = React.useRef(archHeights)
      const archDragRef = React.useRef(null)
      const toggleSection = (name) => {
        const next = { ...folded, [name]: folded[name] !== true }
        foldedSent = true
        setFolded(next)
        writeFolded(next)
        postPanelUi(sessionId, next, litOpen)
      }
      const toggleLiterature = (id) => {
        const next = { ...litOpen }
        if (next[id] === true) delete next[id]
        else next[id] = true
        litSent = true
        setLitOpen(next)
        writeLitOpen(next)
        postPanelUi(sessionId, folded, next)
      }

      /* Adopt the stored set once per page, before the user touches a heading. */
      React.useEffect(() => {
        if (foldedSent) return
        const stored = state === null ? null : state.folded
        if (stored === null || typeof stored !== 'object') return
        if (FOLDED_SECTIONS.every((name) => (folded[name] === true) === (stored[name] === true))) return
        setFolded(stored)
        writeFolded(stored)
      }, [state, folded])

      /* The host copy of open categories arrives with the first poll; adopt it
       * once, unless a click already happened. */
      React.useEffect(() => {
        if (litSent) return
        const stored = state === null ? null : state.literatureOpen
        if (stored === null || typeof stored !== 'object') return
        if (sameOpen(litOpen, stored)) return
        const adopted = {}
        for (const id of Object.keys(stored)) {
          if (stored[id] === true) adopted[id] = true
        }
        setLitOpen(adopted)
        writeLitOpen(adopted)
      }, [state, litOpen])
      const [openItems, setOpenItems] = React.useState(null)
      const [openRun, setOpenRun] = React.useState('')
      const [literature, setLiterature] = React.useState({ loading: true, categories: [], count: 0, error: '' })
      const [openLit, setOpenLit] = React.useState('')
      const rootRef = React.useRef(null)

      React.useEffect(() => { ensurePanelStyles() }, [])

      /* The host answers a failed request with a stable code plus an English
         message. Known codes carry their own copy here, so the panel reports a
         failure in the reader's language instead of mixing the two; an unknown
         code keeps the host detail behind a translated frame. */
      const PANEL_ERROR_TEXT = {
        'panel.untrusted': '面板请求必须来自本机界面',
        'panel.no-project': '找不到这个会话所属的项目',
        'panel.method': '不支持这个请求方式',
        'panel.approval-mode': '审批模式只能是 required 或 auto',
        'panel.decision-mode': '决策方式只能是 human 或 advisor',
        'panel.decision': '决定只能是 approved 或 rejected',
        'panel.zotero-key': 'Zotero 条目必须是 8 位 key',
        'panel.no-card': '找不到这张架构卡',
        'panel.empty-note': '备注内容为空',
        'panel.unknown-op': '未知操作'
      }

      function panelErrorText(data, fallback) {
        const code = data !== null && typeof data === 'object' && typeof data.code === 'string' ? data.code : ''
        const copy = PANEL_ERROR_TEXT[code]
        if (copy !== undefined) return t(copy)
        const message = typeof fallback === 'string' && fallback !== '' ? fallback : ''
        return tf('操作失败：{message}', { message })
      }

      const load = React.useCallback(async () => {
        const seq = loadSeq.current + 1
        loadSeq.current = seq
        try {
          const response = await fetch(`${PANEL_ROUTE}?session=${encodeURIComponent(sessionId || '')}`)
          const data = await response.json()
          if (seq !== loadSeq.current) return
          if (!response.ok || !data.ok) throw new Error(panelErrorText(data, data.error || `HTTP ${response.status}`))
          setState(data)
          setError('')
        } catch (failure) {
          if (seq !== loadSeq.current) return
          setError(failure.message)
        }
      }, [sessionId])

      React.useEffect(() => {
        load()
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') load()
        }, 5000)
        const onVisible = () => {
          if (document.visibilityState === 'visible') load()
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
          clearInterval(timer)
          document.removeEventListener('visibilitychange', onVisible)
        }
      }, [load])

      React.useEffect(() => {
        let cancelled = false
        const loadLiterature = async () => {
          try {
            const response = await fetch(`${LITERATURE_ROUTE}?session=${encodeURIComponent(sessionId || '')}`)
            const body = await response.text()
            let data = null
            try { data = JSON.parse(body) } catch { data = null }
            if (!response.ok || data === null || !data.ok) {
              const message = data !== null && typeof data.error === 'string'
                ? data.error
                : response.status === 404
                  ? t('文献接口未就绪，重启 DSH 后可用')
                  : `HTTP ${response.status}`
              throw new Error(message)
            }
            if (!cancelled) setLiterature({ loading: false, categories: data.categories || [], count: data.count || 0, error: '' })
          } catch (failure) {
            if (!cancelled) setLiterature({ loading: false, categories: [], count: 0, error: failure.message })
          }
        }
        loadLiterature()
        const timer = setInterval(() => {
          if (document.visibilityState === 'visible') loadLiterature()
        }, 8000)
        return () => { cancelled = true; clearInterval(timer) }
      }, [sessionId])

      React.useEffect(() => {
        if (toast === '') return undefined
        const timer = setTimeout(() => setToast(''), 2600)
        return () => clearTimeout(timer)
      }, [toast])

      const architectures = (state && state.architectures) || []
      const visibleArch = architectures.filter((entry) => entry.archived !== true)
      const archivedArch = architectures.filter((entry) => entry.archived === true)
      const historyOpen = showArchivedArch && archivedArch.length > 0
      const card = visibleArch.find((entry) => entry.id === selectedCard) || visibleArch[0]
      const activeCardId = card?.id || ''
      React.useEffect(() => {
        if (selectedCard === activeCardId) return
        setSelectedCard(activeCardId)
        setSelectedNodes([])
      }, [selectedCard, activeCardId])
      const archCardById = new Map(visibleArch.map((entry) => [entry.id, entry]))
      const linkedCardsOf = (entry) => (Array.isArray(entry.architectures) ? entry.architectures : [])
        .map((id) => archCardById.get(id))
        .filter((entry) => entry !== undefined)
      const worklog = (state && state.worklog) || {}
      const cards = (state && state.cards) || []
      const runs = (state && state.runs) || []
      const runState = (entry) => (entry.state === undefined ? entry.status : entry.state)
      const finishedRuns = runs.filter((entry) => /^(completed|stopped|failed|canceled|rejected)$/.test(runState(entry)))
      const finishedRunsTotal = Number.isInteger(state?.finishedRunsTotal) ? state.finishedRunsTotal : finishedRuns.length
      const visibleRuns = showFinishedRuns ? runs : runs.filter((entry) => /^(completed|stopped|failed|canceled|rejected)$/.test(runState(entry)) === false)
      const liteMode = state !== null && state !== undefined && state.mode === 'lite'
      const team = liteMode ? [] : ((state && state.team) || [])
      const experimentSettings = (state && state.experimentSettings) || { approval: 'required' }
      const decisionMode = liteMode ? 'human' : (state && state.decisionMode === 'advisor' ? 'advisor' : 'human')

      const toggleNode = React.useCallback((id) => {
        setSelectedNodes((current) => (current.indexOf(id) >= 0 ? current.filter((item) => item !== id) : [...current, id]))
      }, [])
      const extendSelection = React.useCallback((ids) => {
        setSelectedNodes((current) => Array.from(new Set([...current, ...ids])))
      }, [])
      const clearSelection = React.useCallback(() => setSelectedNodes([]), [])
      const openLinkedArch = React.useCallback((id) => {
        if (typeof id !== 'string' || id === '') return
        setSelectedCard(id)
        setSelectedNodes([])
        if (folded.arch === true) {
          const next = { ...folded, arch: false }
          foldedSent = true
          setFolded(next)
          writeFolded(next)
          postPanelUi(sessionId, next, litOpen)
        }
        if (typeof requestAnimationFrame !== 'function') return
        requestAnimationFrame(() => {
          const rootEl = rootRef.current
          const section = rootEl === null ? null : rootEl.querySelector('#rtp-arch-section')
          if (section !== null) section.scrollIntoView({ block: 'start', behavior: 'smooth' })
        })
      }, [folded, litOpen, sessionId])

      async function postPanel(payload, message) {
        setBusy(true)
        try {
          const response = await fetch(PANEL_ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ ...payload, sessionId })
          })
          const data = await response.json()
          if (!response.ok || !data.ok) throw new Error(panelErrorText(data, data.error || `HTTP ${response.status}`))
          setState(data)
          setError('')
          setToast(message)
          return true
        } catch (failure) {
          setToast(failure.message)
          return false
        } finally {
          setBusy(false)
        }
      }

      function setApprovalMode(mode) {
        postPanel({ op: 'approval-mode', mode }, mode === 'auto' ? t('实验审批方式已设为自动审批。') : t('实验审批方式已设为需要审批。'))
      }

      function setDecisionMode(mode) {
        postPanel({ op: 'decision-mode', mode }, mode === 'advisor' ? t('阻塞项改由 advisor 决策。') : t('阻塞项改由你决策。'))
      }

      function decideItem(itemId, decision) {
        postPanel({ op: 'item', itemId, decision }, decision === 'accept' ? t('工作项已确认完成。') : t('工作项已退回进行中。'))
      }

      function decideRun(runId, decision) {
        postPanel({ op: 'approve', runId, decision }, decision === 'approved' ? t('实验已批准。') : t('实验已拒绝。'))
      }

      function cancelRunRequest(runId) {
        postPanel({ op: 'cancel', runId }, t('实验已撤销。'))
      }

      // The sidebar preview opens text, code, images, PDF and office files; an
      // archive or a media file has no viewer there, so the host hands it to
      // the OS. The host decides which, from the file's suffix.
      function openThroughHost(filePath) {
        void fetch(PANEL_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ op: 'open-file', path: filePath, sessionId })
        })
          .then((response) => response.json().catch(() => ({})).then((body) => {
            if (body !== null && body.ok === true) setToast(t('已用默认应用打开'))
            else setToast(String(body !== null && body.error ? body.error : t('打开失败')))
          }))
          .catch(() => setToast(t('打开失败')))
      }

      function openDeliverable(event, file) {
        if (event !== undefined && typeof event.stopPropagation === 'function') event.stopPropagation()
        if (file === null || typeof file !== 'object') return
        const api = pluginCtx === null || typeof pluginCtx.get !== 'function' ? undefined : pluginCtx.get('sidebarRight')
        if (String(file.kind) === 'url' && typeof file.url === 'string' && file.url.length > 0
          && api !== undefined && typeof api.openTab === 'function') {
          api.openTab('browser', { params: { url: file.url } })
          return
        }
        const filePath = typeof file.path === 'string' ? file.path : ''
        if (file.native === true) {
          openThroughHost(filePath)
          return
        }
        // openResource takes a dsh-resource:// address, never a plain file URL,
        // and the sidebar's file preview claims only a session-scoped address;
        // the host builds that address for this session.
        if (typeof file.address === 'string' && file.address.length > 0
          && api !== undefined && typeof api.openResource === 'function') {
          try {
            api.openResource(file.address)
            return
          } catch (failure) {
            void failure
          }
        }
        if (filePath !== '') {
          openThroughHost(filePath)
          return
        }
        setToast(t('打开失败'))
      }

      function quoteSelection() {
        if (card === undefined || selectedNodes.length === 0) return
        const text = `Architecture: ${card.id} (v${card.version})\nNodes: ${selectedNodes.join(', ')}`
        try {
          const actx = pluginCtx !== null && typeof pluginCtx.sessions?.scope === 'function' ? pluginCtx.sessions.scope(sessionId) : undefined
          const conversation = actx !== undefined && typeof actx.get === 'function' ? actx.get('conversation') : undefined
          const shell = conversation !== undefined && typeof conversation.input?.for === 'function' ? conversation.input.for(actx) : undefined
          const actions = shell === undefined ? undefined : shell.actions
          if (actions !== undefined && typeof actions.insertQuote === 'function' && actions.insertQuote(text) !== false) {
            setSelectedNodes([])
            setToast(t('已加入输入框'))
            if (typeof window !== 'undefined') window.setTimeout(focusComposer, 30)
            return
          }
        } catch (failure) {
          void failure
        }
        try {
          navigator.clipboard.writeText(text)
          setToast(t('已复制引用，粘贴到输入框'))
        } catch (failure) {
          void failure
          setToast(text)
        }
      }

      function insertIntoComposer(text, message) {
        try {
          const actx = pluginCtx !== null && typeof pluginCtx.sessions?.scope === 'function' ? pluginCtx.sessions.scope(sessionId) : undefined
          const conversation = actx !== undefined && typeof actx.get === 'function' ? actx.get('conversation') : undefined
          const shell = conversation !== undefined && typeof conversation.input?.for === 'function' ? conversation.input.for(actx) : undefined
          const actions = shell === undefined ? undefined : shell.actions
          if (actions !== undefined && typeof actions.insertQuote === 'function' && actions.insertQuote(text) !== false) {
            setToast(message)
            if (typeof window !== 'undefined') window.setTimeout(focusComposer, 30)
            return true
          }
        } catch (failure) {
          void failure
        }
        try {
          navigator.clipboard.writeText(text)
          setToast(t('已复制引用，粘贴到输入框'))
        } catch (failure) {
          void failure
          setToast(text)
        }
        return false
      }

      function copyCitation(text, message) {
        try {
          navigator.clipboard.writeText(text)
          setToast(message)
        } catch (failure) {
          void failure
          setToast(text)
        }
      }

      function citationOf(entry) {
        return entry.citationKey || entry.key
      }

      function citeOf(entry) {
        return `\\cite{${citationOf(entry)}}`
      }

      function insertCitation(entry) {
        insertIntoComposer(citeOf(entry), t('已加入输入框'))
      }

      function referenceOfItem(entry) {
        return tf('@工作项 #{id}「{title}」', { id: entry.id, title: entry.title })
      }

      function referenceOfRun(entry) {
        return tf('@实验 {name}', { name: entry.name })
      }

      function insertReference(text) {
        insertIntoComposer(text, t('已加入输入框'))
      }

      /* The @ badge is a button, not a mention resolver: it drops a short,
       * quotable reference into the chat input, where the agent can read it. */
      function atButton(key, text) {
        return h('button', {
          key,
          type: 'button',
          className: 'rtp-at',
          title: t('插入引用到输入框'),
          'aria-label': t('插入引用到输入框'),
          onClick: (event) => {
            event.stopPropagation()
            insertReference(text)
          }
        }, '@')
      }

      function openLiteratureItem(entry) {
        // A web page cannot follow zotero://: the browser refuses the scheme and
        // Electron only hands http(s) links to the OS. The host builds the fixed
        // link from the item key and starts it, so the desktop app opens the item.
        const key = String(entry.key || '')
        if (key === '') return
        void fetch(PANEL_ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ op: 'open-zotero', id: key, sessionId })
        })
          .then((response) => response.json().catch(() => ({})).then((body) => {
            if (body !== null && body.ok === true) setToast(t('已在 Zotero 中打开'))
            else setToast(String(body !== null && body.error ? body.error : t('打开失败')))
          }))
          .catch(() => setToast(t('打开失败')))
      }

      const header = h('div', { key: 'header', className: 'rtp-header' }, [
        h('div', { key: 'objective', className: 'rtp-title' }, worklog.objective || t('尚未设置研究目标'))
      ])

      const archLabel = (entry) => {
        const title = String(entry.title || entry.id || '').trim()
        if (title === '') return String(entry.id || t('架构'))
        const chars = (text) => Array.from(text)
        let label = title
        // The chip already sits in its group row, so a leading "实现：" adds no
        // information and made every card in the group look identical. Drop it
        // and keep the specific part of the title.
        const report = String(entry.group || '').trim()
        const strip = (prefix) => {
          if (prefix === '') return ''
          const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          return label.replace(new RegExp(`^${escaped}\\s*[:：·|/-]\\s*`), '')
        }
        const withoutGroup = strip(report)
        if (withoutGroup !== '' && withoutGroup !== label) label = withoutGroup
        else {
          const parts = label.split(/[:：]/)
          if (parts.length > 1 && parts[0].trim() !== '' && chars(parts[0].trim()).length <= 8) {
            const rest = parts.slice(1).join('：').trim()
            if (rest !== '') label = rest
          }
        }
        label = label.trim() || title
        return chars(label).length <= 14 ? label : `${chars(label).slice(0, 14).join('')}…`
      }
      const archBrief = (entry) => {
        const label = archLabel(entry)
        const lines = [`${label} · v${entry.version}`]
        const title = entry.title || entry.id
        if (title !== label) lines.push(tf('标题：{title}', { title }))
        lines.push(tipText(t(entry.description || entry.summary || CARD_KIND_LABELS[entry.kind] || '架构')))
        return lines
      }
      const archiveCard = async (entry, archived) => {
        const saved = await postPanel(
          { op: 'archive', id: entry.id, archived },
          archived ? tf('已归档「{label}」。', { label: archLabel(entry) }) : tf('已恢复「{label}」。', { label: archLabel(entry) })
        )
        if (!saved || archived) return
        setSelectedCard(entry.id)
        setSelectedNodes([])
      }
      const archGroups = () => {
        const groups = new Map()
        for (const entry of visibleArch) {
          const name = t(entry.group || CARD_KIND_LABELS[entry.kind] || '架构')
          const list = groups.get(name) || []
          list.push(entry)
          groups.set(name, list)
        }
        return Array.from(groups.entries())
      }
      const archGroupList = archGroups()
      const archChips = visibleArch.length === 0 ? null : h('div', { key: 'seg', className: 'rtp-archgroups' },
        archGroupList.map(([groupName, entries]) => h('div', {
          key: `group-${groupName}`,
          className: 'rtp-archgroup'
        }, [
          h('div', { key: 'name', className: 'rtp-archgroupname', title: groupName },
            h('span', { key: 'text', className: 'rtp-archgroupname-text' }, groupName)),
          h('div', { key: 'chips', className: 'rtp-archgroupchips' },
            entries.map((entry) => h('div', {
              key: entry.id,
              className: `rtp-architem${entry.id === (card && card.id) ? ' on' : ''}`
            }, [
              h('button', {
                key: 'pick',
                type: 'button',
                className: `rtp-arch${entry.id === (card && card.id) ? ' on' : ''}`,
                'aria-label': archBrief(entry).join('; '),
                onClick: () => {
                  setSelectedCard(entry.id)
                  setSelectedNodes([])
                },
                onMouseEnter: (event) => openTip(event, archBrief(entry)),
                onMouseLeave: () => setHover(null)
              }, h('span', { key: 't', className: 'rtp-arch-t' }, archLabel(entry))),
              h('button', {
                key: 'archive',
                type: 'button',
                className: 'rtp-archarchive',
                disabled: busy,
                title: `${t('归档')} ${archLabel(entry)}`,
                'aria-label': `${t('归档')} ${archLabel(entry)}`,
                onClick: (event) => {
                  event.stopPropagation()
                  archiveCard(entry, true)
                }
              }, h(ArchiveIcon, { size: 13 }))
            ])))
        ])))

      const teamOn = team.filter((member) => String(member.status).toLowerCase() === 'running').length
      const teamPill = (status) => {
        const value = String(status ?? '').toLowerCase()
        const tone = value === 'running' ? 'on' : value === 'provisioning' ? 'warn' : value === 'failed' ? 'err' : 'off'
        if (value === 'inactive') {
          return h('span', { key: 'pill', className: 'rtp-idle', title: t('空闲') })
        }
        if (value === 'running') {
          // The word 运行中 ate the width the member name needs; the dot keeps the
          // state visible and the hover card still spells it out.
          return h('span', { key: 'pill', className: 'rtp-idle on', title: t('运行中') })
        }
        return h('span', { key: 'pill', className: `rtp-pill ${tone}` }, memberLabel(value))
      }
      const openTip = React.useCallback((event, lines, badges, memberTip = false) => {
        const rootEl = rootRef.current
        if (rootEl === null) return
        const marks = Array.isArray(badges)
          ? badges.filter((badge) => badge !== null && typeof badge === 'object' && String(badge.text || '').trim() !== '')
          : []
        const rect = event.currentTarget.getBoundingClientRect()
        const box = rootEl.getBoundingClientRect()
        const width = Math.min(memberTip ? 320 : 244, Math.max(160, box.width - 16))
        const height = estimateTipHeight(lines, width) + (marks.length > 0 ? 20 : 0)
        const scrollTop = rootEl.scrollTop || 0
        const anchor = rect.left - box.left + 21
        const left = Math.max(8, Math.min(anchor - 26, box.width - width - 8))
        const arrow = Math.max(12, Math.min(anchor - left - 5, width - 20))
        const below = rect.bottom - box.top + scrollTop + 9
        const top = below + height > box.height + scrollTop
          ? Math.max(8, rect.top - box.top + scrollTop - height - 9)
          : below
        setHover({ lines, memberTip, badges: marks, left, top, arrow, anchorBottom: rect.bottom - box.top + scrollTop, anchorTop: rect.top - box.top + scrollTop, height, width, adjusted: false })
      }, [])
      const closeTip = React.useCallback(() => setHover(null), [])

      React.useEffect(() => {
        const el = tipRef.current
        const rootEl = rootRef.current
        if (el === null || rootEl === null || hover === null || hover.adjusted === true) return
        const box = rootEl.getBoundingClientRect()
        const scrollTop = rootEl.scrollTop || 0
        const height = el.offsetHeight
        const tallest = box.height + scrollTop - 16
        let top = hover.anchorBottom + 9
        if (top + height > tallest) top = hover.anchorTop - 9 - height
        top = Math.max(8, Math.min(top, tallest - height))
        setHover({ ...hover, top, height, adjusted: true })
      }, [hover])

      const teamSection = h(Section, {
        key: 'team',
        title: t('团队'),
        collapsed: folded.team === true,
        onToggle: () => toggleSection('team')
      }, team.length === 0
        ? h('div', { key: 'empty', className: 'rtp-empty' }, t('还没有队友'))
        : h('div', { key: 'grid', className: 'rtp-teamgrid' }, team.map((member) => {
            const on = String(member.status).toLowerCase() === 'running'
            const brief = memberBrief(member)
            const showBrief = event => openTip(event, brief.split('\n'), null, true)
            return h('div', {
              key: member.id || member.name,
              className: `rtp-mem${member.role === 'lead' ? ' is-lead' : ''}`,
              'aria-label': brief.replaceAll('\n', '; '),
              tabIndex: 0,
              onFocus: showBrief,
              onBlur: () => setHover(null),
              onKeyDown: event => { if (event.key === 'Escape') setHover(null) },
              onMouseEnter: showBrief,
              onMouseLeave: () => setHover(null)
            }, [
              h('span', { key: 'av', className: `rtp-avatar${on ? ' is-on' : ''}` }, [
                h('span', { key: 'ch' }, (member.name || '?').slice(0, 1)),
                on ? h('span', { key: 'p', className: 'rtp-pulse' }) : null
              ].filter(Boolean)),
              h('span', { key: 'nm', className: 'rtp-membername' }, member.name || t('未命名成员')),
              teamPill(member.status)
            ].filter(Boolean))
          })))

      /* The resize handle changes one card's height while it is dragged; the
         value is committed to localStorage on release, so a drag does not
         rewrite storage on every pointer move. */
      const archHeightOf = (entry) => {
        if (entry === null || entry === undefined) return ARCH_HEIGHT_DEFAULT
        return clampArchHeight(archHeights[entry.id] ?? ARCH_HEIGHT_DEFAULT)
      }
      const applyArchHeight = (id, value) => {
        const next = { ...archHeightsRef.current, [id]: clampArchHeight(value) }
        archHeightsRef.current = next
        setArchHeights(next)
      }
      const beginArchResize = (event) => {
        if (event.button !== undefined && event.button !== 0) return
        if (card === undefined) return
        event.preventDefault()
        archDragRef.current = {
          pointerId: event.pointerId,
          startY: event.clientY,
          startHeight: archHeightOf(card)
        }
        setArchResizing(true)
        const handle = event.currentTarget
        if (handle === null || typeof handle.setPointerCapture !== 'function') return
        try { handle.setPointerCapture(event.pointerId) } catch (failure) { void failure }
      }
      const moveArchResize = (event) => {
        const drag = archDragRef.current
        if (drag === null || drag.pointerId !== event.pointerId || card === undefined) return
        applyArchHeight(card.id, drag.startHeight + event.clientY - drag.startY)
      }
      const endArchResize = (event) => {
        const drag = archDragRef.current
        if (drag === null) return
        if (event !== undefined && event.pointerId !== undefined && event.pointerId !== drag.pointerId) return
        archDragRef.current = null
        setArchResizing(false)
        writeArchHeights(archHeightsRef.current)
        const handle = event === undefined ? null : event.currentTarget
        if (handle === null || typeof handle.releasePointerCapture !== 'function') return
        try { handle.releasePointerCapture(drag.pointerId) } catch (failure) { void failure }
      }
      const resetArchHeight = (event) => {
        if (event !== undefined) event.preventDefault()
        if (card === undefined) return
        applyArchHeight(card.id, ARCH_HEIGHT_DEFAULT)
        writeArchHeights(archHeightsRef.current)
      }
      const stepArchHeight = (event) => {
        if (card === undefined) return
        if (event.key === 'Home') {
          resetArchHeight(event)
          return
        }
        const direction = event.key === 'ArrowDown' || event.key === 'PageDown' ? 1
          : event.key === 'ArrowUp' || event.key === 'PageUp' ? -1
            : 0
        if (direction === 0) return
        event.preventDefault()
        const step = event.key === 'PageDown' || event.key === 'PageUp' ? 64 : 24
        applyArchHeight(card.id, archHeightOf(card) + direction * step)
        writeArchHeights(archHeightsRef.current)
      }

      const archSection = h(Section, {
        key: 'arch',
        id: 'rtp-arch-section',
        title: t('架构'),
        count: 0,
        collapsed: folded.arch === true,
        onToggle: () => toggleSection('arch'),
        action: folded.arch === true ? undefined : h('div', { key: 'acts', className: 'rtp-arch-actions' }, [
          archivedArch.length === 0 ? null : h('button', {
            key: 'history', type: 'button', className: 'rtp-toggle',
            'aria-expanded': historyOpen,
            onClick: () => setShowArchivedArch(!historyOpen)
          }, historyOpen ? t('隐藏已归档') : tf('已归档 {count}', { count: archivedArch.length })),
          typeof state?.autoArchiveArchitectures !== 'boolean' ? null : h('label', {
            key: 'auto', title: t('自动归档本项目中不再使用的架构卡')
          }, [
            h('input', {
              key: 'check', type: 'checkbox', checked: state.autoArchiveArchitectures, disabled: busy,
              onChange: (event) => {
                const enabled = event.target.checked
                void postPanel({ op: 'architecture-auto', enabled }, enabled ? t('已开启架构卡自动归档。') : t('已关闭架构卡自动归档。'))
              }
            }), t('自动归档')
          ])
        ])
      }, [
        !historyOpen ? null : h('div', { key: 'history', className: 'rtp-archgroups rtp-arch-history' },
          archivedArch.map(entry => h('div', { key: entry.id, className: 'rtp-arch-restore' }, [
            h('span', { key: 'title', className: 'rtp-grow rtp-arch-t', title: `${entry.title || ''} #${entry.id}` },
              entry.title ? `${entry.title} · #${entry.id}` : `#${entry.id}`),
            h('button', {
              key: 'restore', type: 'button', className: 'rtp-toggle', disabled: busy,
              'aria-label': `${t('恢复')} ${entry.title || ''} #${entry.id}`,
              onClick: () => archiveCard(entry, false)
            }, t('恢复'))
          ]))),
        visibleArch.length === 0
          ? historyOpen ? null : h('div', { key: 'empty', className: 'rtp-empty' }, t('暂无架构卡片'))
          : h('div', { key: 'body' }, [
              archChips,
              h(ArchitectureCanvas, {
                key: 'canvas',
                card,
                height: archHeightOf(card),
                copy: localeTick,
                selected: selectedNodes,
                onToggle: toggleNode,
                onNodeHover: openTip,
                onNodeHoverEnd: closeTip,
                onMarquee: extendSelection,
                onClear: clearSelection
              }),
              h('div', {
                key: 'resize',
                className: `rtp-arch-resize${archResizing ? ' is-dragging' : ''}`,
                role: 'separator',
                'aria-orientation': 'horizontal',
                'aria-label': t('调整架构图高度'),
                'aria-valuemin': ARCH_HEIGHT_MIN,
                'aria-valuemax': ARCH_HEIGHT_MAX,
                'aria-valuenow': archHeightOf(card),
                title: t('拖动底部边缘调整高度，双击恢复默认'),
                tabIndex: 0,
                onPointerDown: beginArchResize,
                onPointerMove: moveArchResize,
                onPointerUp: endArchResize,
                onPointerCancel: endArchResize,
                onLostPointerCapture: endArchResize,
                onDoubleClick: resetArchHeight,
                onKeyDown: stepArchHeight
              }),
              /* The node rows that used to sit here repeated the labels and
                 summaries the canvas already draws, and they pushed the
                 selection bar away from the diagram as soon as a few nodes were
                 picked. The canvas is the reading surface: select and quote
                 straight from it. */
              h('div', { key: 'annot', className: 'rtp-annot' }, [
                selectedNodes.length === 0
                  ? h('span', { key: 'l' }, t('单击或框选节点，针对它提问'))
                  : h('span', { key: 'l' }, tf('已选择 {count} 个节点', { count: selectedNodes.length })),
               /* A node id is shown with a # wherever it appears as a chip, the
                  same way the hover card's id badge does it, so a bare slug
                  such as "pet" never reads as another label. The quoted text
                  keeps the bare ids: that is what the tool accepts. */
                ...selectedNodes.slice(0, 4).map((id) => h('span', { key: id, className: 'rtp-pill' }, `#${id}`)),
                selectedNodes.length > 4 ? h('span', { key: 'more', className: 'rtp-pill' }, `+${selectedNodes.length - 4}`) : null,
                selectedNodes.length === 0
                  ? null
                  : h('button', {
                      key: 'quote',
                      type: 'button',
                      className: 'rtp-primary',
                      style: { marginLeft: 'auto', height: '27px', padding: '0 10px', fontSize: '13.5px' },
                      onClick: quoteSelection
                    }, t('引用', 'Quote'))
              ])
            ])
      ])

      const isFinishedCard = (entry) => /^(done|canceled)$/.test(entry.status)
      const parentIdOf = (entry) => (typeof entry.parent === 'string' ? entry.parent : '')
      const cardById = new Map(cards.map((entry) => [entry.id, entry]))
      const isChildCard = (entry) => {
        const parent = parentIdOf(entry)
        return parent !== '' && parent !== entry.id && cardById.has(parent)
      }
      // A step belongs to its gated item: hide it only when that item is hidden,
      // never because the step itself finished (the 已完成 toggle is about items).
      const parentHidden = (entry) => {
        const parent = parentIdOf(entry)
        if (parent === '' || parent === entry.id || cardById.has(parent) === false) return false
        return showFinished === false && isFinishedCard(cardById.get(parent))
      }
      const visibleCards = cards.filter((entry) => parentHidden(entry) === false && (isChildCard(entry) || showFinished || isFinishedCard(entry) === false))
      /* A step whose parent is missing from the payload is still a step: drawn
         as a top-level row it reads as a deliverable waiting for acceptance, and
         its 确认完成/退回 actions would be wrong. The host ships every parent, so
         this only covers data whose parent file was deleted; group those rows and
         say why instead of quietly promoting them. */
      const hasParentRef = (entry) => {
        const parent = parentIdOf(entry)
        return parent !== '' && parent !== entry.id
      }
      const cardIdSet = new Set(cards.map((entry) => entry.id))
      const orphanSteps = cards.filter((entry) => hasParentRef(entry) && cardIdSet.has(parentIdOf(entry)) === false)
      const orphanIds = new Set(orphanSteps.map((entry) => entry.id))
      /* A finished step is not shown anyway, so only the open ones are worth a
         line of their own; finished orphans stay filtered out and silent. */
      const openOrphans = orphanSteps.filter((entry) => isFinishedCard(entry) === false)
      const finishedCount = cards.filter((entry) => isChildCard(entry) === false && orphanIds.has(entry.id) === false && isFinishedCard(entry)).length
      const visibleIds = new Set(visibleCards.map((entry) => entry.id))
      const childrenOf = new Map()
      const nested = new Set()
      for (const entry of visibleCards) {
        const parent = typeof entry.parent === 'string' ? entry.parent : ''
        if (parent === '' || parent === entry.id || visibleIds.has(parent) === false) continue
        if (childrenOf.has(parent) === false) childrenOf.set(parent, [])
        childrenOf.get(parent).push(entry)
        nested.add(entry.id)
      }
      const STEP_BUCKET = { in_progress: 0, todo: 1, blocked: 2, in_review: 3, done: 4, canceled: 5 }
      const stepOrder = (a, b) => (STEP_BUCKET[a.status] ?? 9) - (STEP_BUCKET[b.status] ?? 9)
        || String(a.created || a.updated || '').localeCompare(String(b.created || b.updated || ''))
      for (const list of childrenOf.values()) list.sort(stepOrder)
      const topCards = visibleCards.filter((entry) => nested.has(entry.id) === false && orphanIds.has(entry.id) === false)
      const autoOpen = (entry, depth) => depth === 0 && entry.status === 'in_progress'
      const isOpen = (entry, depth) => openItems === null ? autoOpen(entry, depth) : openItems.has(entry.id)
      const toggleItem = (entry, depth) => {
        const next = openItems === null
          ? new Set(visibleCards.filter((card) => autoOpen(card, 0)).map((card) => card.id))
          : new Set(openItems)
        if (isOpen(entry, depth)) next.delete(entry.id)
        else next.add(entry.id)
        setOpenItems(next)
      }
      const itemRow = (entry, depth) => {
        const kids = childrenOf.get(entry.id) || []
        const open = isOpen(entry, depth)
        const linked = linkedCardsOf(entry)
        return h('div', {
          key: entry.id,
          className: `${depth === 0 ? 'rtp-row' : 'rtp-subrow'}${open ? ' open' : ''}`,
          onClick: (event) => {
            if (depth > 0) event.stopPropagation()
            toggleItem(entry, depth)
          }
        }, [
          h('span', { key: 'dot', className: 'rtp-dot', style: { background: statusTone(entry.status) } }),
          h('div', { key: 'main', className: 'rtp-rowmain' }, [
            h('div', { key: 't', className: 'rtp-rowtitle' }, [
              h('span', { key: 'text', className: 'rtp-rowtitletext' }, entry.title),
              depth === 0 && entry.kind === 'gated' && entry.status === 'in_review'
                ? h('span', { key: 'decide', className: 'rtp-rowdecide' }, [
                    h('button', { key: 'ok', type: 'button', className: 'rtp-mini ok', disabled: busy, onClick: (event) => { event.stopPropagation(); decideItem(entry.id, 'accept') } }, t('确认完成')),
                    h('button', { key: 'no', type: 'button', className: 'rtp-mini no', disabled: busy, onClick: (event) => { event.stopPropagation(); decideItem(entry.id, 'return') } }, t('退回'))
                  ])
                : h('span', {
                    key: 'chip',
                    className: 'rtp-chip',
                    style: { color: statusTone(entry.status), borderColor: 'color-mix(in srgb,currentColor 30%,transparent)', background: 'color-mix(in srgb,currentColor 9%,transparent)' }
                  }, statusLabel(entry.status)),
              atButton('ref', referenceOfItem(entry))
            ]),
            h('div', { key: 'm', className: 'rtp-rowmeta' }, [
              /* An id reads as a #tag everywhere it is shown, matching the
                 hover card badge and the reference text the @ button drops:
                 "#cardiac-fapi-guide-cleanup". A bare slug would look like
                 another word in the meta line. */
              h('span', { key: 'id', className: 'rtp-id' }, `#${entry.id}`),
              entry.owner ? ` · @${entry.owner}` : '',
              entry.next ? tf(' · 下一步 {next}', { next: entry.next }) : '',
              entry.deliverables && entry.deliverables.length ? tf(' · 附件 {count}', { count: entry.deliverables.length }) : '',
              linked.length > 0 ? tf(' · 关联 {count}', { count: linked.length }) : '',
              entry.updated ? ` · ${formatSince(entry.updated)}` : '',
            ]),
            open && entryExtra(entry, depth) !== ''
              ? h('div', { key: 'extra', className: 'rtp-itemextra' }, entryExtra(entry, depth))
              : null,
            open && linked.length > 0
              ? h('div', { key: 'archlinks', className: 'rtp-itemlinks' }, [
                  h('span', { key: 'l', className: 'rtp-itemlinkslabel' }, t('关联架构')),
                  ...linked.map((item) => h('button', {
                    key: item.id,
                    type: 'button',
                    className: 'rtp-archlink',
                    title: archLabel(item),
                    'aria-label': tf('打开架构图 {label}', { label: archLabel(item) }),
                    onClick: (event) => {
                      event.stopPropagation()
                      openLinkedArch(item.id)
                    }
                  }, archLabel(item)))
                ])
              : null,
            open && Array.isArray(entry.deliverables) && entry.deliverables.length > 0
              ? h('div', { key: 'files', className: 'rtp-files' }, [
                  h('span', { key: 'l', className: 'rtp-fileslabel' }, t('交付文件')),
                  ...entry.deliverables.map((file, index) => h('button', {
                    key: `file-${index}`,
                    type: 'button',
                    className: file.exists === false ? 'rtp-file missing' : 'rtp-file',
                    title: file.exists === false ? tf('{path}（未找到）', { path: file.path || file.url }) : (file.path || file.url),
                    onClick: (event) => openDeliverable(event, file)
                  }, file.label || file.path || file.url))
                ])
              : null
          ]),
          open && kids.length > 0
            ? h('div', { key: 'kids', className: 'rtp-subitems' }, kids.map((kid) => itemRow(kid, depth + 1)))
            : null
        ])
      }
      const cardsSection = h(Section, {
        key: 'cards',
        fixedHeight: true,
        title: t('工作项'),
        collapsed: folded.cards === true,
        onToggle: () => toggleSection('cards'),
        action: h('div', { key: 'acts', style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
          finishedCount === 0 ? null : h('button', {
            key: 'finished',
            type: 'button',
            className: 'rtp-toggle',
            onClick: () => setShowFinished(!showFinished)
          }, showFinished ? t('隐藏已完成') : tf('已完成 {count}', { count: finishedCount })),
          liteMode ? null : h('select', {
            key: 'decision',
            className: 'rtp-sel',
            value: decisionMode,
            title: t('阻塞项决策方式'),
            onChange: (event) => setDecisionMode(event.target.value)
          }, [
            h('option', { key: 'human', value: 'human' }, t('人工决策')),
            h('option', { key: 'advisor', value: 'advisor' }, t('智能决策'))
          ])
        ])
      }, topCards.length === 0 && openOrphans.length === 0
        ? h('div', { key: 'empty', className: 'rtp-empty' }, t('暂无工作项'))
        : [
            topCards.length === 0
              ? null
              : h('div', { key: 'list', className: 'rtp-items' }, topCards.map((entry) => itemRow(entry, 0))),
            openOrphans.length === 0
              ? null
              : h('div', { key: 'orphans', className: 'rtp-hint' }, tf('有 {count} 个未关闭的内部步骤找不到父工作项，无法显示：{ids}', {
                  count: String(openOrphans.length),
                  ids: openOrphans.slice(0, 6).map((entry) => `#${entry.id}`).join(', ') +
                    (openOrphans.length > 6 ? ` +${openOrphans.length - 6}` : '')
                }))
          ])

      const approvalSelect = h('select', {
        key: 'mode',
        className: 'rtp-sel',
        value: experimentSettings.approval,
        onChange: (event) => setApprovalMode(event.target.value),
        title: t('实验审批方式')
      }, [
        h('option', { key: 'required', value: 'required' }, t('需要审批')),
        h('option', { key: 'auto', value: 'auto' }, t('自动审批'))
      ])

      const reloadNeeded = state !== null && (state.runtimeInfo?.protocol !== 2 || state.runtimeInfo.stale === true)
      const reloadKey = reloadNeeded ? JSON.stringify([sessionId, state.runtimeInfo?.protocol, state.runtimeInfo?.stale === true]) : null
      React.useEffect(() => {
        if (ignoredReload !== null && ignoredReload !== reloadKey) setIgnoredReload(null)
      }, [reloadKey, ignoredReload])
      const runsSection = h(Section, {
        key: 'runs',
        fixedHeight: true,
        title: t('实验'),
        collapsed: folded.runs === true,
        onToggle: () => toggleSection('runs'),
        action: h('div', { key: 'acts', style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
          finishedRunsTotal === 0 ? null : h('button', {
            key: 'finished',
            type: 'button',
            className: 'rtp-toggle',
            onClick: () => setShowFinishedRuns(!showFinishedRuns)
          }, showFinishedRuns ? t('隐藏已完成') : tf('已完成 {count}', { count: finishedRunsTotal })),
          approvalSelect
        ])
      }, h('div', { className: 'rtp-exp' }, [
        state && !reloadNeeded && (state.pipeline || state.policy) ? pipelineSummary(state) : null,
        runs.length === 0
        ? h('div', { key: 'empty', className: 'rtp-empty' }, t('暂无实验记录'))
        : visibleRuns.length === 0
        ? h('div', { key: 'empty', className: 'rtp-empty' }, t('暂无进行中或待启动的实验'))
        : h('div', { key: 'list' }, [
            ...visibleRuns.map((entry) => {
            const state = entry.state === undefined ? entry.status : entry.state
            const pending = state === 'awaiting_approval'
            const unstarted = state === 'approved' || state === 'planned'
            const elapsed = entry.startedAt ? formatElapsed(entry.elapsedMs) : ''
            const timed = state === 'running' ? tf('已进行 {elapsed}', { elapsed }) : state === 'completed' || state === 'stopped' || state === 'failed' ? tf('用时 {elapsed}', { elapsed }) : ''
            const meta = [
              entry.resource,
              state === 'approved' && entry.blocker ? t('阻塞中') :
                state === 'approved' && typeof entry.prepared === 'boolean' ? (entry.prepared ? t('已准备') : t('未准备')) : '',
              elapsed === '' ? '' : timed
            ].filter(Boolean).join(' · ')
            const open = openRun === entry.name
            return h('div', {
              key: entry.name,
              className: open ? 'rtp-row open' : 'rtp-row',
              onClick: () => setOpenRun(open ? '' : entry.name)
            }, [
              h('span', { key: 'dot', className: 'rtp-dot', style: { background: statusTone(state) } }),
              h('div', { key: 'main', className: 'rtp-rowmain' }, [
                h('div', { key: 't', className: 'rtp-rowtitle' }, [
                  h('span', { key: 'name', className: 'rtp-rowtitletext', title: entry.name, style: { fontFamily: 'var(--dsw-font-family-mono)', fontSize: '14px' } }, entry.name),
                  seedDots(entry.seeds) === null ? null : h('span', { key: 'seeds', className: 'rtp-seeds' }, seedDots(entry.seeds))
                ]),
                meta ? h('div', { key: 'm', className: 'rtp-rowmeta' }, meta) : null,
                entry.stopWarning ? h('strong', { key: 'stop' }, t('异常停止')) : null,
                entry.launchWarning ? h('strong', { key: 'launch' }, t('启动顺序冲突')) : null
              ]),
              h('div', { key: 'act', className: 'rtp-rowend' }, [
                pending
                  ? h('span', { key: 'decide', style: { display: 'flex', gap: '6px' } }, [
                      h('button', { key: 'ok', type: 'button', className: 'rtp-mini ok', disabled: busy, onClick: (event) => { event.stopPropagation(); decideRun(entry.name, 'approved') } }, t('批准')),
                      h('button', { key: 'no', type: 'button', className: 'rtp-mini no', disabled: busy, onClick: (event) => { event.stopPropagation(); decideRun(entry.name, 'rejected') } }, t('拒绝'))
                    ])
                  : h('span', { key: 'chip', style: { display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 } }, [
                      h('span', {
                        key: 'label',
                        className: 'rtp-chip',
                        style: {
                          flexShrink: 0,
                          color: statusTone(state),
                          borderColor: 'color-mix(in srgb,currentColor 30%,transparent)',
                          background: 'color-mix(in srgb,currentColor 9%,transparent)'
                        }
                      }, statusLabel(state)),
                      unstarted
                        ? h('button', { key: 'withdraw', type: 'button', className: 'rtp-mini no', disabled: busy, onClick: (event) => { event.stopPropagation(); cancelRunRequest(entry.name) } }, t('撤销'))
                        : null
                    ]),
                atButton('ref', referenceOfRun(entry))
              ]),
              open ? h('div', { key: 'x', className: 'rtp-itemextra rtp-rowextra' }, [
                readinessChips(entry),
                Number.isFinite(entry.priority) ? h('div', { key: 'priority' }, tf('优先级 {priority}', entry)) : null,
                entry.owner || entry.eta ? h('div', { key: 'contact' }, runContact(entry)) : null,
                entry.blocker ? h('div', { key: 'blocker' }, tf('阻塞：{text}', { text: entry.blocker })) : null,
                entry.seeds ? h('div', { key: 'seeds' }, tf('种子：{seeds}', entry)) : null,
                entry.budget ? h('div', { key: 'budget' }, tf('预算 {budget}', entry)) : null,
                entry.budgetSource ? h('div', { key: 'source' }, tf('预算来源：{source}', { source: budgetSourceLabel(entry.budgetSource) })) : null,
                entry.stopWarning ? h('div', { key: 'warning' }, String(entry.stopWarning)) : null,
                entry.launchWarning ? h('div', { key: 'launch-warning' }, String(entry.launchWarning)) : null,
                entry.question ? h('div', { key: 'q' }, tf('问题：{text}', { text: entry.question })) : null,
                entry.hypothesis ? h('div', { key: 'h' }, tf('假设：{text}', { text: entry.hypothesis })) : null,
                entry.decisionRule ? h('div', { key: 'd' }, tf('判定：{text}', { text: entry.decisionRule })) : null,
                entry.reason ? h('div', { key: 'r' }, tf('原因：{text}', { text: entry.reason })) : null,
                entry.evidence ? h('div', { key: 'e' }, tf('证据：{text}', { text: entry.evidence })) : null,
                h('div', { key: 'a' }, [
                  entry.startedAt ? tf('开始 {time}', { time: entry.startedAt.slice(0, 16).replace('T', ' ') }) : '',
                  entry.finishedAt ? tf(' · 结束 {time}', { time: entry.finishedAt.slice(0, 16).replace('T', ' ') }) : '',
                  entry.canceledAt ? tf('撤销 {time}', { time: entry.canceledAt.slice(0, 16).replace('T', ' ') }) : ''
                ].join(''))
              ]) : null
            ])
          }),
            showFinishedRuns && finishedRuns.length < finishedRunsTotal
              ? h('div', { key: 'runs-truncated', className: 'rtp-empty' }, tf('仅显示最近 {shown} 条已完成，共 {total} 条', { shown: finishedRuns.length, total: finishedRunsTotal }))
              : null
          ])
      ]))

      const literatureSection = h(Section, {
        key: 'literature',
        fixedHeight: true,
        title: t('文献'),
        collapsed: folded.literature === true,
        onToggle: () => toggleSection('literature')
      },
        literature.loading
          ? [h('div', { key: 'loading', className: 'rtp-empty' }, t('读取文献…'))]
          : literature.error !== ''
            ? [h('div', { key: 'error', className: 'rtp-empty' }, literature.error)]
            : literature.categories.length === 0
              ? [h('div', { key: 'empty', className: 'rtp-empty' }, t('还没有文献分类'))]
              : h('div', { key: 'list', className: 'rtp-lit' }, literature.categories.map((category) => {
                  const open = litOpen[category.id] === true
                  return h('div', { key: category.id, className: 'rtp-litgroup' }, [
                    h('div', {
                      key: 'head',
                      className: 'rtp-litcat',
                      role: 'button',
                      tabIndex: 0,
                      'aria-expanded': open ? 'true' : 'false',
                      title: open ? t('收起') : t('展开'),
                      onClick: () => toggleLiterature(category.id),
                      onKeyDown: (event) => {
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        toggleLiterature(category.id)
                      }
                    }, [
                      h('svg', {
                        key: 'chev',
                        className: open ? 'rtp-secchev' : 'rtp-secchev is-collapsed',
                        width: 10,
                        height: 10,
                        viewBox: '0 0 10 10',
                        'aria-hidden': 'true'
                      }, [
                        h('path', {
                          key: 'p',
                          d: open ? 'M2.5 4 L5 6.7 L7.5 4' : 'M4 2.5 L6.7 5 L4 7.5',
                          fill: 'none',
                          stroke: 'currentColor',
                          strokeWidth: 1.4,
                          strokeLinecap: 'round',
                          strokeLinejoin: 'round'
                        })
                      ]),
                      h('span', { key: 'label', className: 'rtp-litcatlabel' }, category.label),
                      h('span', { key: 'count', className: 'rtp-count' }, category.entries.length)
                    ]),
                    open === false
                      ? null
                      : h('div', { key: 'entries', className: 'rtp-lititems' }, category.entries.length === 0
                        ? h('div', { key: 'none', className: 'rtp-litnone' }, t('暂无条目'))
                        : category.entries.map((entry) => h('div', {
                            key: entry.key,
                            className: openLit === entry.key ? 'rtp-row open' : 'rtp-row',
                            onClick: () => setOpenLit(openLit === entry.key ? '' : entry.key)
                          }, [
                            h('div', { key: 'main', className: 'rtp-rowmain' }, [
                              h('div', { key: 't', className: 'rtp-rowtitle' }, entry.title || entry.key),
                              h('div', { key: 'm', className: 'rtp-rowmeta' }, [
                                entry.authors.length > 0 ? entry.authors.join(', ') : t('未署名'),
                                entry.year ? ` · ${entry.year}` : '',
                                ` · ${entry.key}`
                              ]),
                              openLit === entry.key && entry.note
                                ? h('div', { key: 'note', className: 'rtp-litnote' }, entry.note)
                                : null
                            ]),
                            h('div', { key: 'act', className: 'rtp-litact' }, [
                              h('button', {
                                key: 'quote',
                                type: 'button',
                                className: 'rtp-ghost',
                                title: t('插入引用到会话输入框'),
                                onClick: (event) => { event.stopPropagation(); insertCitation(entry) }
                              }, t('引用')),
                              h('button', {
                                key: 'open',
                                type: 'button',
                                className: 'rtp-ghost',
                                title: t('在 Zotero 中打开'),
                                onClick: (event) => { event.stopPropagation(); openLiteratureItem(entry) }
                              }, t('打开'))
                            ])
                          ])))
                  ])
                })))

      const activityRows = (Array.isArray(state?.activity) ? state.activity : []).slice(0, 15)
      const activitySection = h(Section, {
        key: 'activity',
        fixedHeight: true,
        title: t('最近动态'),
        collapsed: folded.activity === true,
        onToggle: () => toggleSection('activity')
      },
        activityRows.length === 0
          ? [h('div', { key: 'empty', className: 'rtp-empty' }, t('还没有动态'))]
          : h('div', { key: 'list', className: 'rtp-actlist rtp-items' }, activityRows.map((row, index) => {
              const type = ['progress', 'decision', 'evidence', 'status'].includes(row?.type) ? row.type : 'progress'
              const ref = String(row?.ref ?? '').trim()
              const summary = activitySummary(row)
              const text = ref === '' ? summary : `${ref}: ${summary}`
              const meta = [activityTime(row?.at), activityTypeLabel(type), String(row?.by ?? '').trim()].filter(Boolean).join(' · ')
              return h('div', { key: `${type}:${row?.at || ''}:${ref}:${index}`, className: 'rtp-actrow' }, [
                h('span', {
                  key: 'dot',
                  className: 'rtp-actdot',
                  style: { background: activityTone(type) },
                  'aria-hidden': 'true'
                }),
                h('div', { key: 'main', className: 'rtp-actmain' }, [
                  h('div', { key: 'text', className: 'rtp-acttext' }, text),
                  meta === '' ? null : h('div', { key: 'meta', className: 'rtp-actmeta' }, meta)
                ])
              ])
            })))

      const duoOpen = folded.cards !== true && folded.runs !== true
      const cardsAndRuns = h('div', {
        key: 'duo',
        className: duoOpen ? 'rtp-duo is-pair' : 'rtp-duo'
      }, [cardsSection, runsSection])

      const bottomOpen = folded.literature !== true && folded.activity !== true
      const bottomPair = h('div', {
        key: 'bottom',
        className: bottomOpen ? 'rtp-duo is-pair' : 'rtp-duo'
      }, [literatureSection, activitySection])

      const body = state === null && error === ''
        ? h('div', { key: 'skel', className: 'rtp-section' }, [
            h('div', { key: 'a', className: 'rtp-skel', style: { width: '46%', height: '8px' } }),
            h('div', { key: 'b', className: 'rtp-skel', style: { width: '86%', height: '13px', marginTop: '12px' } }),
            h('div', { key: 'c', className: 'rtp-skel', style: { width: '64%', height: '10px', marginTop: '10px' } })
          ])
        : (liteMode ? [archSection, cardsAndRuns, bottomPair] : [teamSection, archSection, cardsAndRuns, bottomPair])

      return h('div', { className: 'rtp-root', ref: rootRef }, [
        header,
        reloadNeeded && ignoredReload !== reloadKey ? h('div', { key: 'reload', className: 'rtp-error rtp-reload' }, [
          h('span', { key: 'message', role: 'alert' }, t('研究插件后端版本已过期。请在任务结束后重载插件或重启 DSH。')),
          h('button', { key: 'ignore-reload', type: 'button', className: 'rtp-toggle', onClick: () => setIgnoredReload(reloadKey) }, t('本次忽略'))
        ]) : null,
        error === '' ? null : h('div', { key: 'error', className: 'rtp-error' }, error),
        ...(Array.isArray(body) ? body : [body]),
        hover === null ? null : h('div', {
        ref: tipRef,
          key: 'tip',
          className: hover.memberTip ? 'rtp-tip rtp-membertip' : 'rtp-tip',
          style: { left: `${hover.left}px`, top: `${hover.top}px`, width: hover.memberTip ? `${hover.width}px` : undefined }
        }, [
          h('span', { key: 'arrow', className: 'rtp-tiparrow', style: { left: `${hover.arrow}px` } }),
          h('div', { key: 'body', className: 'rtp-tipbody' }, [
            Array.isArray(hover.badges) && hover.badges.length > 0
              ? h('div', { key: 'badges', className: 'rtp-tipbadges' }, hover.badges.map((badge, index) => h('span', {
                key: `b${index}`,
                className: 'rtp-tipbadge',
                style: { borderColor: badge.color }
              }, String(badge.text))))
              : null,
            ...hover.lines.map((line, index) => h('div', { key: `l${index}`, className: index === 0 ? 'rtp-tiptitle' : 'rtp-tipline' }, line))
          ])
        ]),
        toast === ''
          ? null
          : h('div', { key: 'toast', role: 'status', className: 'rtp-toast' }, toast)
      ])
    }

    function apply(ctx) {
      /* The panel follows the DSH language setting: read it once here and keep
         listening, so a later switch re-renders every visible string. Nothing
         here may break the panel: the locale service is optional, and reading
         ctx.locale can throw when the service is not mounted yet. */
      let locale
      try {
        locale = typeof ctx.get === 'function' ? ctx.get('locale') : ctx.locale
      } catch (error) {
        locale = undefined
      }
      try {
        if (locale !== undefined && locale !== null && typeof locale.getSnapshot === 'function') {
          setLocale(locale.getSnapshot().active)
          if (typeof ctx.effect === 'function' && typeof locale.subscribe === 'function') {
            ctx.effect(() => locale.subscribe(() => setLocale(locale.getSnapshot().active)), 'research-team-panel:locale')
          }
        }
      } catch (error) {
        setLocale('zh')
      }

      const sessionIdOf = (props) => {
        const value = props || {}
        if (typeof value.sessionId === 'string' && value.sessionId !== '') return value.sessionId
        if (value.session && typeof value.session.id === 'string') return value.session.id
        if (value.scope && typeof value.scope.sessionId === 'string') return value.scope.sessionId
        if (value.tab && typeof value.tab.sessionId === 'string') return value.tab.sessionId
        /* A tab body may be rendered without a session prop; the scope tag on the
           context it receives still names the session the pane belongs to. */
        try {
          const scoped = value.ctx && value.ctx.sessions && typeof value.ctx.sessions.scopeOf === 'function'
            ? value.ctx.sessions.scopeOf(value.ctx)
            : undefined
          if (typeof scoped === 'string' && scoped !== '') return scoped
        } catch (error) {
          /* fall through to the warning below */
        }
        return ''
      }

      pluginCtx = ctx

      /* The native pane slots are registered first and on their own: they are the
         panel's fallback home, and nothing about better-sidebar may take the tab
         down with it. */
      ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab',
        key: 'research-team#panel'
      }, (props) => h(RenderBoundary, null, h(ResearchPanel, { sessionId: sessionIdOf(props) }))))
      /* The chip already draws the descriptor icon through better-sidebar; a second
         icon plus text overflows a narrow chip and the close button overlaps it, so
         the native fallback title stays plain text and lets the host ellipsize. */
      ctx.slots.inject('sidebar.right.pane.tab.title', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab.title',
        key: 'research-team#panel'
      }, () => t('科研')))

      /* Those two cells are only half of the native registration: the sidebar
         dispatches a pane's body and title by the id of the tab type in force,
         and only a type in the registry can ever be opened. With no type the
         panel is an anonymous body no tab can show, which is exactly why it
         vanished whenever better-sidebar was not there to own the tabs. The
         registry is optional — an older host, or one whose right sidebar is
         not mounted, must never take the panel down — so it is read as
         defensively as the locale service above. */
      const NATIVE_TAB_ID = 'research-team#panel'
      const NATIVE_KIND = 'research-team-panel'
      const NATIVE_GUIDE_ID = 'research-team-panel'
      /* Better Sidebar mirrors every tab it hosts into the host registry as a
         type of its own: `dsh-better-sidebar:<descriptor id>`, whose kind is
         the descriptor id and whose guide row is the descriptor id. Its start
         page lists the host's guide rows and one synthetic row per descriptor
         in a single grid, so a guide row of ours would offer the same page
         twice — the duplication the plugin avoids for the editor it takes
         over. Our row therefore exists only while Better Sidebar's mirrored
         row does not: a host without Better Sidebar keeps the panel reachable,
         and a host with it keeps exactly one card. */
      const BETTER_DESCRIPTOR_ID = 'research-team:panel'

      const nativeGuideEntry = () => ({
        id: NATIVE_GUIDE_ID,
        order: 40,
        title: () => t('科研'),
        description: () => t('团队状态：架构、工作项与实验'),
        icon: PanelIcon
      })

      /* Read the question from the registry, not from Better Sidebar's service:
         a plugin whose native surface failed can still provide its service,
         and its row is then missing — the exact case our row falls back for. */
      const hasMirroredRow = (registry) => {
        if (typeof registry.guide !== 'function') return false
        try {
          const rows = registry.guide()
          return Array.isArray(rows) && rows.some((row) => row !== null && typeof row === 'object'
            && row.id === BETTER_DESCRIPTOR_ID && row.providerId !== NATIVE_TAB_ID)
        } catch (error) {
          return false
        }
      }

      let nativeAttempt = null
      const registerNativeTab = (registry) => {
        if (registry === undefined || registry === null || typeof registry.register !== 'function') return
        if (nativeAttempt === registry) return
        nativeAttempt = registry
        try {
          ctx.effect(() => {
            let disposer = null
            let withGuide = null
            let stopped = false
            let syncing = false
            let rejected = false
            const sync = () => {
              /* Registering notifies the registry's subscribers synchronously,
                 and we are one of them: re-entering here would race the
                 half-settled registration and hit its own id. */
              if (stopped || syncing || rejected) return
              syncing = true
              try {
                const wantsGuide = !hasMirroredRow(registry)
                if (disposer !== null && withGuide === wantsGuide) return
                if (disposer !== null) {
                  disposer()
                  disposer = null
                  withGuide = null
                }
                try {
                  disposer = registry.register({
                    /* The id is the key these cells register under, so it stays
                       the one the slots above already use. */
                    id: NATIVE_TAB_ID,
                    kind: NATIVE_KIND,
                    title: () => t('科研'),
                    ...(wantsGuide ? { guide: [nativeGuideEntry()] } : {})
                  })
                  withGuide = wantsGuide
                } catch (error) {
                  /* One registry gets one attempt: the same instance will not
                     start admitting the id on a later notification. */
                  rejected = true
                  console.warn('research-team-panel: native tab type registration failed', error)
                }
              } finally {
                syncing = false
              }
            }
            sync()
            /* Better Sidebar's mirror registers after its own service does, so
               the first sync can still see no row; its registration, and its
               withdrawal, both notify here. */
            let unsubscribe = null
            if (typeof registry.subscribe === 'function') {
              try {
                unsubscribe = registry.subscribe(sync)
              } catch (error) {
                console.warn('research-team-panel: native sidebar subscription failed', error)
              }
            }
            return () => {
              stopped = true
              if (typeof unsubscribe === 'function') {
                try {
                  unsubscribe()
                } catch (error) {
                  /* the registry's own fiber is going away with ours */
                }
              }
              if (disposer !== null) {
                try {
                  disposer()
                } catch (error) {
                  /* same: nothing left to release */
                }
                disposer = null
              }
            }
          }, 'research-team-panel:native-tab-type')
        } catch (error) {
          console.warn('research-team-panel: native tab type registration failed', error)
        }
      }

      try {
        const immediateTabs = typeof ctx.get === 'function' ? ctx.get('sidebarRightTabs') : undefined
        registerNativeTab(immediateTabs)
        /* Same reason as better-sidebar below: the right sidebar may mount after
           this module, and this callback then runs when its registry appears.
           Read the service through `get`, as the sidebar's own consumers do:
           the injected bag is a context, and a bare property read can hand back
           the declaration rather than the provided face. */
        if (typeof ctx.inject === 'function') {
          ctx.inject(['sidebarRightTabs'], (inner) => {
            const injected = typeof inner.get === 'function' ? inner.get('sidebarRightTabs') : undefined
            registerNativeTab(injected !== undefined ? injected : inner.sidebarRightTabs)
          })
        }
      } catch (error) {
        console.warn('research-team-panel: native sidebar registry unavailable', error)
      }

      /* better-sidebar may activate after this module does, so wait for its service
         instead of deciding once at apply time: an immediate ctx.get() misses it on
         a cold start and the tab only reappears when the module is toggled. Any
         failure here is contained: the native type and slots above already carry
         the panel. */
      let registeredFor = null
      const registerBetterTab = (service) => {
        if (service === undefined || service === null || typeof service.registerTab !== 'function') return
        if (registeredFor === service) return
        registeredFor = service
        try {
          ctx.effect(() => service.registerTab({
            id: 'research-team:panel',
            title: t('科研'),
            description: t('团队状态：架构、工作项与实验'),
            icon: (size) => h(PanelIcon, { size: size || 15 }),
            order: 40,
            single: true,
            component: (props) => h(RenderBoundary, null, h(ResearchPanel, { sessionId: sessionIdOf(props) }))
          }))
        } catch (error) {
          console.warn('research-team-panel: better-sidebar registration failed', error)
        }
      }

      try {
        if (typeof ctx.inject === 'function') {
          ctx.inject(['betterSidebar'], (inner) => {
            registerBetterTab(inner.betterSidebar)
          })
        }
        const immediate = typeof ctx.get === 'function' ? ctx.get('betterSidebar') : undefined
        if (immediate !== undefined) registerBetterTab(immediate)
      } catch (error) {
        console.warn('research-team-panel: better-sidebar unavailable', error)
      }

    }


    exports.apply = apply
    exports.name = 'research-team-panel-client'
    exports.inject = ["slots", "sessions"]
    return module.exports
  }
})
