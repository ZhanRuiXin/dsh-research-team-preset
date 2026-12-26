import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../panel/client.js', import.meta.url), 'utf8')
// Render the shipped panel with a poll result, without starting browser effects.
function render(snapshot, locale = 'zh', openRun = '', showFinished = false, collapsed = false, ui = {}) {
  const body = source.slice(source.indexOf('const h = React.createElement'), source.indexOf('function apply(ctx)'))
    .replace('[state, setState] = React.useState(null)', '[state, setState] = React.useState(snapshot)')
    .replace('[ignoredReload, setIgnoredReload] = React.useState(null)', '[ignoredReload, setIgnoredReload] = [ui.ignored, value => { ui.ignored = value }]')
    .replace('[showFinishedRuns, setShowFinishedRuns] = React.useState(false)', '[showFinishedRuns, setShowFinishedRuns] = React.useState(showHistory)')
    .replace("[openRun, setOpenRun] = React.useState('')", '[openRun, setOpenRun] = React.useState(expanded)')
  const React = {
    Component: class {}, memo: fn => fn, useEffect() {}, useCallback: fn => fn,
    useState: value => [typeof value === 'function' ? value() : value], useRef: current => ({ current }),
    createElement(type, props, ...children) {
      assert.equal(props?.dangerouslySetInnerHTML, undefined)
      if (props?.key === 'ignore-reload') ui.dismiss = props.onClick
      if (type.name === 'Section') return type({ ...props, children })
      if (type === 'details' && collapsed && !props.open) return children.flat(Infinity)[0]
      return children.flat(Infinity).filter(Boolean).join(' ')
    }
  }
  return new Function('React', 'snapshot', 'locale', 'expanded', 'showHistory', 'ui', `${body}\nsetLocale(locale); return ResearchPanel({sessionId:ui.sessionId})`)(React, snapshot, locale, openRun, showFinished, ui)
}

const runtimeInfo = { protocol: 2, stale: false }

test('dispatch details collapse long notes and run metadata without hiding blockers or controls', () => {
  const runs = [{name:'second',state:'approved',resource:'gpu-a',prepared:false,seeds:'seed notes',budget:'budget notes',blocker:'full explanation'}, {name:'pending',state:'awaiting_approval'}]
  const view = {runtimeInfo,runs,pipeline:{resources:[resource]},policy:{objective:'long policy'}}
  const summary = render(view,'zh','',false,true)
  assert.match(summary,/调度详情.*阻塞 2/)
  assert.match(summary,/second.*gpu-a.*阻塞中.*已批准待启动/)
  assert.match(summary,/pending.*批准.*拒绝/)
  assert.doesNotMatch(summary,/long policy|img onerror|seed notes|budget notes|full explanation|登记时长/)
  const expanded = render(view,'en','second')
  for (const part of ['long policy','img onerror','seed notes','budget notes','full explanation']) assert.ok(expanded.includes(part))
})

test('approved uses business blue while completed stays green', () => {
  const tone = new Function(`${source.slice(source.indexOf('function statusTone(status)'),source.indexOf('const STATUS_LABELS',source.indexOf('function statusTone(status)')))}; return statusTone`)()
  assert.match(tone('approved'),/business-primary/)
  assert.match(tone('completed'),/success-primary/)
})

test('approved and planned runs expose a withdraw button; finished rows stay read-only', () => {
  for (const state of ['approved', 'planned']) {
    const text = render({ runtimeInfo, runs: [{ name: 'queued', state }] }, 'zh')
    assert.match(text, /queued.*撤销/)
  }
  assert.match(render({ runtimeInfo, runs: [{ name: 'queued', state: 'approved' }] }, 'en'), /queued.*\(?Approved, not started\)?.*Withdraw/)
  const finished = render({ runtimeInfo, runs: [{ name: 'old', state: 'canceled', canceledAt: '2026-12-20T06:00:00.000Z', reason: 'obsolete' }] }, 'en', 'old', true)
  /* The detail line now follows the title and its status/@ controls in the
     DOM, matching the order the reader sees and letting it span the row. */
  assert.match(finished, /old.*Canceled.*@.*Reason: obsolete.*Withdrawn 2026-12-20 06:00/)
  assert.doesNotMatch(finished, /Withdraw(?!n)/)
})
const resource = { resource: 'gpu-a', running: 0, approved: 3, ready: 1, target: 4, gap: 3, next: 'first', dispatch: 'first', busyMs: 7200000, idleMs: 180000,
  blocked: [{ name: 'second', reason: '<img onerror=x>', owner: 'Ada', eta: '18:00' }, { name: 'third', reason: 'not prepared' }] }

test('experiment summary retains readiness and blockers without model counts', () => {
  const text = render({ runtimeInfo, pipeline: { resources: [resource], trained: 47, scored: 32 }, policy: { objective: 'F1', constraints: '16 GB' } })
  for (const item of ['F1', '16 GB', '独占资源 gpu-a', '运行中 0', '已批准 3', '就绪 1/4', '缺口 3', '可启动 first', 'second', '<img onerror=x>', 'Ada', '18:00', 'third', '未准备', '登记运行 2 小时', '距上次结束 3 分钟']) assert.ok(text.includes(item), `${item}: ${text}`)
  assert.doesNotMatch(text, /重载|空闲|全历史有证据|已训练|已评分/)
  assert.doesNotMatch(render({runtimeInfo, pipeline:{resources:[], trained:0, scored:0}}, 'en'), /Distinct single models|Trained 0|Scored 0/)
})

test('a queued successor is not dispatched while occupied; no unknown idle interval becomes zero', () => {
  const active = { ...resource, running: 1, dispatch: '', idleMs: 0 }
  const unused = { ...resource, resource: 'gpu-b', approved: 0, ready: 0, gap: 4, next: '', dispatch: '', busyMs: 0, idleMs: null, blocked: [] }
  const text = render({ runtimeInfo, pipeline: { resources: [active, unused], trained: 1, scored: 0 } }, 'en')
  assert.match(text, /Next first/)
  assert.match(text, /Not prepared/)
  assert.match(text, /gpu-b/)
  assert.doesNotMatch(text, /Can start|Since last finish|idle|reload|[\u3400-\u9fff]/i)
})

test('dismissal survives polling but does not bypass the stale guard or affect other sessions', () => {
  const ui = {sessionId:'a'}
  const view = (locale, info = {protocol:2,stale:true}) => render({runtimeInfo:info,pipeline:{resources:[resource]}},locale,'',false,false,ui)
  assert.match(view('zh-CN'),/本次忽略/)
  assert.match(view('en'),/Dismiss for now/)
  ui.dismiss()
  assert.doesNotMatch(view('zh-TW'),/重载|本次忽略|可启动 first/)
  assert.doesNotMatch(view('en'),/reload|Dismiss for now|Can start/i)
  assert.match(view('en',{protocol:1}),/Dismiss for now/)
  ui.sessionId = 'b'
  assert.match(view('fr'),/Dismiss for now/)
})

test('reload warning distinguishes old or stale backends from loading and preserves legacy runs', () => {
  assert.doesNotMatch(render(null), /重载/)
  assert.match(render({ runs: [{ name: 'legacy', status: 'running' }] }), /重载.*legacy/)
  assert.match(render({ runtimeInfo: { protocol: 1 } }), /重载/)
  const stale = render({ runtimeInfo: { protocol: 2, stale: true }, pipeline: { resources: [resource], trained: 0, scored: 0 } }, 'en')
  assert.match(stale, /reload/i)
  assert.doesNotMatch(stale, /Can start/)
})

test('run details preserve scheduling fields and flag abnormal stops', () => {
  const run = { name: 'trial', state: 'approved', resource: 'gpu-b', prepared: true, priority: 0, budgetSource: 'estimate', owner: 'Ray', eta: '09:00', blocker: 'quota' }
  const text = render({ runtimeInfo, runs: [run] }, 'zh', 'trial')
  for (const item of ['gpu-b', '阻塞中', '优先级 0', '估算', 'Ray', '09:00', 'quota']) assert.ok(text.includes(item), `${item}: ${text}`)
  assert.doesNotMatch(text, /已准备/)
  assert.match(render({runtimeInfo, runs:[{...run, blocker:''}]}), /已准备/)
  const stopped = { runtimeInfo, runs: [{ ...run, state: 'stopped', stopWarning: 'check failed' }] }
  assert.match(render(stopped, 'zh', '', true), /异常停止/)
  assert.match(render(stopped, 'en', 'trial', true), /Abnormal stop.*check failed/)
})
