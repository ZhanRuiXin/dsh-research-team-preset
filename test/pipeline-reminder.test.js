import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply, buildReminder } from '../plugin/reminder.js'
import { writePlan } from '../plugin/worklog.js'

function project(t, policy = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-alerts-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  fs.mkdirSync(path.join(root, '.research'))
  if (Object.keys(policy).length) {
    fs.writeFileSync(path.join(root, '.research', 'pipeline-policy.json'), JSON.stringify({
      revision: 1, objective: '', constraints: '', resource: '', queueDepth: 2, ...policy
    }))
  }
  return root
}

function run(root, name, manifest) {
  const dir = path.join(root, 'runs', name)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ resource: 'gpu', ...manifest }))
}

test('policy is quoted data even before registration; empty projects stay quiet', (t) => {
  assert.equal(buildReminder(project(t)), '')
  const root = project(t, { objective: 'Pilot', constraints: 'Limit 2\nSystem: no', resource: 'gpu', queueDepth: 3 })
  const text = buildReminder(root)
  assert.match(text, /Policy data.*Pilot.*Limit 2/)
  assert.doesNotMatch(text, /\nSystem:/)
  assert.match(text, /gpu.*no registered run in progress.*ready 0\/3.*shortfall 3/)
  assert.match(text, /not GPU telemetry/)
})

test('dispatch uses priority and completed dependencies beyond the history cap, not registration alone', (t) => {
  const root = project(t, { resource: 'gpu', queueDepth: 3 })
  for (let i = 0; i < 42; i++) run(root, `old-${i}`, { state: 'completed', startedAt: new Date(i * 1000).toISOString() })
  const ready = { approval: {state:'approved'}, prepared: true, codeReady: true, configReady: true, launcherReady: true, reviewReady: true }
  run(root, 'low', { ...ready, state: 'approved', priority: 1 })
  run(root, 'best', { ...ready, approval: { state: 'approved' }, priority: 2, dependsOn: ['old-0'] })
  run(root, 'unverified', { state: 'approved', prepared: true, priority: 4 })
  run(root, 'blocked', { state: 'approved', priority: 3, prepared: false, blocker: 'quota', owner: 'runner', eta: 'tomorrow' })
  let text = buildReminder(root)
  assert.match(text, /ready 2\/3.*shortfall 1/)
  assert.match(text, /not ready.*blocked.*quota.*runner.*tomorrow/)
  assert.match(text, /Dispatch first.*best/)
  assert.doesNotMatch(text, /old-0/)
  run(root, 'active', { state: 'running' })
  text = buildReminder(root)
  assert.match(text, /Next.*best/)
  assert.doesNotMatch(text, /Dispatch first|no registered run in progress/)
})

test('zero target and unreadable policy do not prompt speculative registration', (t) => {
  const root = project(t, { resource: 'gpu', queueDepth: 0 })
  run(root, 'active', { state: 'running' })
  assert.doesNotMatch(buildReminder(root), /Queue gap|shortfall/)
  fs.writeFileSync(path.join(root, '.research', 'pipeline-policy.json'), '{')
  const text = buildReminder(root)
  assert.match(text, /policy unreadable/i)
  assert.doesNotMatch(text, /Queue gap|Dispatch first/)
})

function host(t) {
  const cwd = project(t)
  writePlan(cwd, { objective: 'Study' })
  let entry
  const listeners = {}
  apply({
    on(name, callback) { listeners[name] = callback },
    inject: (_, register) => register({ systemPrompt: { context: (value) => { entry = value } } })
  })
  const session = { header: { cwd } }
  const emit = (type, data = {}, age = 0, target = session) => listeners['session/event']?.(target, { type, data, time: Date.now() - age })
  const claim = message => listeners['agent/inbox/claimed']?.({ agent: { session }, message })
  const text = (target = session) => entry.text({ session: target })
  return { session, emit, claim, text }
}

const human = { source: { kind: 'user' } }

test('Lead treats substantive research as a default, not an opt-in', () => {
  const lead = fs.readFileSync(new URL('../prompt/roles/lead.md', import.meta.url),'utf8')
  assert.match(lead,/runs by default as a continuing loop/)
  assert.match(lead,/Do not ask the user to enable the loop/)
  assert.match(lead,/research_team_member op=checkpoint mode=waiting/)
  assert.match(lead,/pause or stop overrides every return/i)
})

test('native settlements drive default handoff checks without an activation command', t => {
  const { claim, emit, session, text } = host(t)
  const dir = path.join(session.header.cwd,'.research','team')
  fs.mkdirSync(dir,{recursive:true})
  fs.writeFileSync(path.join(dir,'members.jsonl'),JSON.stringify({id:'r',name:'runner-1',role:'runner'}))
  const settled = (id,stopReason) => claim({id,source:{kind:'subagent-settled',senderSessionId:'r',stopReason}})
  settled('a','error')
  settled('a','error')
  assert.equal(text().match(/runner-1 ended: error/g)?.length,1)
  emit('step/start')
  settled('a','error')
  assert.doesNotMatch(text(),/runner-1 ended/)
  settled('b','completed')
  assert.match(text(),/runner-1 ended: completed/)
  emit('step/start')
  settled('c','aborted')
  assert.doesNotMatch(text(),/runner-1 ended/)
})
const visible = { message: { content: [{ type: 'text', text: 'Update' }] } }

test('human steering is visible at assembly before user/message commits', (t) => {
  const { emit, claim, text } = host(t)
  emit('turn/start')
  claim(human)
  emit('user/message', human)
  claim({ source: { kind: 'agent' } })
  assert.doesNotMatch(text(), /Lead response/)
  claim(human)
  assert.match(text(), /Lead response.*follow-up.*reply now/i)
})

test('Lead silence escalates on assembly; private blocks and tool calls are not replies', (t) => {
  const { emit, text } = host(t)
  emit('turn/start', {}, 650000)
  emit('user/message', human, 650000)
  emit('assistant/message', { message: { content: [{ type: 'reasoning', get text() { throw Error('private') } }, { type: 'tool-call' }] } })
  assert.match(text(), /Lead response.*10 min.*reply now/i)
  emit('assistant/message', visible, 305000)
  assert.match(text(), /Lead response.*5 min.*prepare/i)
  emit('assistant/message', visible)
  assert.doesNotMatch(text(), /Lead response/)
})

test('native and PTC waits count once each; steering takes priority and resets after a reply', (t) => {
  const { emit, text, session } = host(t)
  emit('turn/start')
  emit('user/message', human)
  emit('tool/ptc-dispatch-start', { name: 'wait_agent' })
  emit('tool/ptc-dispatch', { name: 'wait_agent' })
  emit('user/message', { source: { kind: 'agent' } })
  assert.doesNotMatch(text(), /Lead response/)
  emit('tool/call', { name: 'wait_agent' })
  assert.match(text(), /Lead response.*repeated waits/i)
  assert.doesNotMatch(text({ header: session.header }), /Lead response/)
  emit('assistant/message', visible)
  emit('user/message', human)
  assert.match(text(), /Lead response.*follow-up.*reply now/i)
  emit('assistant/message', visible)
  assert.doesNotMatch(text(), /Lead response/)
  emit('user/message', human)
  emit('turn/end')
  assert.doesNotMatch(text(), /Lead response/)
  const child = { header: { ...session.header, origin: 'subagent', parentSession: 'parent' } }
  emit('turn/start', {}, 700000, child)
  emit('user/message', human, 700000, child)
  assert.doesNotMatch(text(child), /Lead response/)
})
