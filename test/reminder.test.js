import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { apply, buildReminder, REMINDER_CONTEXT, REMINDER_ORDER } from '../plugin/reminder.js'
import { readItem, upsertItem, writePlan, writeWorklogSettings } from '../plugin/worklog.js'

function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-reminder-'))
  fs.mkdirSync(path.join(root, '.research', 'architecture'), { recursive: true })
  return root
}

function card(root, name, value) {
  fs.writeFileSync(path.join(root, '.research', 'architecture', name), JSON.stringify(value))
}

function run(root, id, value) {
  const dir = path.join(root, 'runs', id)
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(value))
}

test('the reminder lists open items, live cards and unfinished runs', () => {
  const root = project()
  writePlan(root, { objective: 'Ship the calibration study', milestone: 'pilot' })
  upsertItem(root, { id: 'fix-bug', title: 'Fix the loader', status: 'in_progress', owner: 'builder', kind: 'gated' })
  upsertItem(root, { id: 'blocked-run', title: 'Run the sweep', status: 'blocked', blocked: 'waiting on data', owner: 'runner', kind: 'gated' })
  upsertItem(root, { id: 't-old', title: 'Old gate', status: 'todo', kind: 'gated' })
  upsertItem(root, { id: 'finished', title: 'Old thing', status: 'done', kind: 'internal', parent: 't-old' })
  card(root, 'm1.json', { id: 'm1', title: 'Method overview', group: '方法', version: 3, archived: false })
  card(root, 'm2.json', { id: 'm2', title: 'Retired', group: '方法', version: 1, archived: true })
  run(root, 'run-a', { state: 'running' })
  run(root, 'run-b', { state: 'completed' })
  const text = buildReminder(root)
  assert.match(text, /Research ledger reminder/)
  assert.match(text, /Ship the calibration study/)
  assert.match(text, /fix-bug Fix the loader \(in_progress, builder\)/)
  assert.match(text, /blocked-run .*waiting on data/)
  assert.match(text, /Method overview/)
  assert.match(text, /run-a running/)
  assert.match(text, /Recently completed \(1\): finished \(Old thing\)/)
  assert.doesNotMatch(text, /Retired/)
  assert.doesNotMatch(text, /run-b/)
})

test('the reminder marks a step as inside its parent', () => {
  const root = project()
  upsertItem(root, { id: 't-parent', title: 'Parent gate', status: 'in_progress', owner: 'lead', kind: 'gated' })
  upsertItem(root, { id: 's-step', title: 'Read the draft', status: 'todo', owner: 'researcher', kind: 'internal', parent: 't-parent' })
  const text = buildReminder(root)
  assert.match(text, /s-step Read the draft \(todo, researcher\) \(step of t-parent\)/)
})

test('the reminder names unowned and Lead-owned items as delegation gaps', () => {
  const root = project()
  upsertItem(root, { id: 'idle-step', title: 'Read the draft', status: 'todo', kind: 'gated' })
  upsertItem(root, { id: 'lead-step', title: 'Integrate results', status: 'in_progress', owner: 'lead', kind: 'gated' })
  const text = buildReminder(root)
  assert.match(text, /Unowned or Lead-owned open items \(2\)/)
  assert.match(text, /idle-step \(todo, unowned\)/)
  assert.match(text, /lead-step \(in_progress, lead\)/)
  upsertItem(root, { id: 'idle-step', title: 'Read the draft', status: 'todo', owner: 'researcher' })
  upsertItem(root, { id: 'lead-step', title: 'Integrate results', status: 'in_progress', owner: 'builder' })
  assert.doesNotMatch(buildReminder(root), /Unowned or Lead-owned/)
})

test('a project without a ledger has no reminder', () => {
  const root = project()
  assert.equal(buildReminder(root), '')
})

test('the context resolves the project from the assembling agent', () => {
  const root = project()
  writePlan(root, { objective: 'Enough' })
  const entries = []
  const ctx = {
    get: () => undefined,
    inject: (names, register) => register({ systemPrompt: { context: (entry) => entries.push(entry) } })
  }
  apply(ctx)
  assert.equal(entries.length, 1)
  assert.equal(entries[0].name, REMINDER_CONTEXT)
  assert.equal(entries[0].order, REMINDER_ORDER)
  const text = entries[0].text({ agent: { session: { header: { cwd: root } } } })
  assert.match(text, /Enough/)
  assert.equal(entries[0].text({}), '')
})

test('the context follows the Host working directory and the 0.2.3 session shape', () => {
  const original = project()
  writePlan(original, { objective: 'Old project' })
  const moved = project()
  writePlan(moved, { objective: 'Moved project' })
  const entries = []
  const ctx = {
    get: (name) => (name === 'workingDirectory' ? { get: () => moved } : undefined),
    inject: (names, register) => register({ systemPrompt: { context: (entry) => entries.push(entry) } })
  }
  apply(ctx)
  // DSH 0.2.3 passes `session`; the header keeps the original project while
  // the working-directory projection follows the Host's move.
  const text = entries[0].text({ session: { header: { cwd: original } } })
  assert.match(text, /Moved project/)
  assert.doesNotMatch(text, /Old project/)
})

test('switching to advisor mode keeps existing blockers visible without transferring user authority', () => {
  const root = project()
  upsertItem(root, { id: 'b-1', title: 'Blocked work', status: 'blocked', blocked: 'waiting on GPUs', kind: 'gated' })
  assert.match(buildReminder(root), /Decision mode: human/)
  writeWorklogSettings(root, { blockedMode: 'advisor' })
  const text = buildReminder(root)
  assert.match(text, /Existing blocked items \(1\): b-1/)
  assert.doesNotMatch(text, /Blocked items the advisor decides/)
  assert.match(text, /research_decision/)
  assert.match(text, /user-only approvals/)
})

test('advisor guidance precedes the first refused transition and follows a switch back', () => {
  const root = project()
  upsertItem(root, { id: 'scope', title: 'Choose baseline', kind: 'gated', owner: 'designer' })
  writeWorklogSettings(root, { blockedMode: 'advisor' })
  const text = buildReminder(root)
  assert.match(text, /Decision mode: advisor.*no new blocked/i)
  assert.doesNotMatch(text, /Existing blocked items/)
  assert.match(upsertItem(root, { id: 'scope', status: 'blocked', blocked: 'baseline' }).error, /user-only approvals/)
  writeWorklogSettings(root, { blockedMode: 'human' })
  assert.doesNotMatch(buildReminder(root), /no new blocked/i)
  assert.equal(upsertItem(root, { id: 'scope', status: 'blocked', blocked: 'baseline' }).item.status, 'blocked')
})

test('mixed experiment queues show every approved row and separate pending approval', () => {
  const root = project()
  for (const id of ['a', 'b', 'c', 'd']) run(root, id, { state: 'running' })
  const runningOnly = buildReminder(root)
  assert.doesNotMatch(runningOnly, /Approved, not started|Awaiting approval/)
  assert.match(runningOnly, /4 running\./)
  assert.match(runningOnly, /Queue gap: 4 run\(s\) running with no registered successor/)
  run(root, 'e', { state: 'awaiting_approval' })
  run(root, 'f', { state: 'approved' })
  const text = buildReminder(root)
  assert.match(text, /Unfinished experiments \(6\): 4 running, 1 approved not started \(queue\), 1 awaiting approval\./)
  assert.match(text, /- Running \(4\): a running; b running; c running; d running/)
  assert.match(text, /- Approved, not started — the visible launch queue \(1\): f approved/)
  assert.match(text, /these are queue rows, not running jobs, and they must remain visible in the panel/)
  assert.match(text, /- Awaiting approval \(1\): e awaiting_approval\. Do not launch these until the user approves/)
  assert.doesNotMatch(text, /Check approved runs|\+2 more|Queue gap/)
})

test('approved queue rows are listed even when alphabetical order would put them after many running names', () => {
  const root = project()
  for (const id of ['alpha-1', 'alpha-2', 'alpha-3', 'alpha-4', 'alpha-5']) run(root, id, { state: 'running' })
  run(root, 'zeta-approved-1', {
    state: 'approved',
    status: 'approved',
    createdAt: '2026-12-20T06:00:02.000Z',
    approval: { state: 'approved', by: 'user' }
  })
  run(root, 'zeta-approved-2', {
    state: 'approved',
    status: 'approved',
    createdAt: '2026-12-20T06:00:01.000Z',
    approval: { state: 'approved', by: 'user' }
  })
  run(root, 'omega-completed', { state: 'completed', startedAt: '2026-12-01T00:00:00.000Z' })
  const text = buildReminder(root)
  assert.match(text, /Unfinished experiments \(7\): 5 running, 2 approved not started \(queue\)\./)
  assert.match(text, /- Approved, not started — the visible launch queue \(2\): zeta-approved-2 approved; zeta-approved-1 approved/)
  assert.doesNotMatch(text, /omega-completed/)
})

test('an experiment directory outside runs/ is not a run', () => {
  const root = project()
  const stray = path.join(root, '.research', 'runs', 'stray')
  fs.mkdirSync(stray, { recursive: true })
  fs.writeFileSync(path.join(stray, 'manifest.json'), JSON.stringify({ state: 'running' }))
  run(root, 'real-run', { state: 'running' })
  const text = buildReminder(root)
  assert.match(text, /real-run running/)
  assert.doesNotMatch(text, /stray/)
})

test('the reminder names active teammates by alias and their latest open item', () => {
  const root = project()
  const team = path.join(root, '.research', 'team')
  fs.mkdirSync(team, { recursive: true })
  const members = path.join(team, 'members.jsonl')
  const rows = [
    { id: 'child-1', name: 'builder-1', role: 'builder' },
    { id: 'child-2', name: 'builder-2', role: 'builder', archived: true, trigger: 'phase-boundary' },
    { id: 'child-3', name: 'runner-1', role: 'runner' },
    { id: 'child-4', name: 'writer-1', role: 'writer' }
  ]
  fs.writeFileSync(members, rows.map((row) => JSON.stringify(row)).join('\n') + '\n')
  upsertItem(root, { id: 'fix-loader', title: 'Fix the loader', status: 'in_progress', owner: 'builder', kind: 'gated' })
  upsertItem(root, { id: 'sweep-b', title: 'Run the sweep', status: 'blocked', blocked: 'waiting on GPUs', owner: 'runner', kind: 'gated' })
  upsertItem(root, { id: 'old-builder', title: 'Done builder work', status: 'done', owner: 'builder', kind: 'gated' })

  let text = buildReminder(root)
  assert.match(text, /Active teammates \(3\): builder-1 \(builder; latest open item fix-loader, in_progress\); runner-1 \(runner; latest open item sweep-b, blocked\); writer-1 \(writer; no open item\)/)
  assert.doesNotMatch(text, /builder-2/)

  // When the caller supplies the host archive set, it decides the way it does
  // for `research_team_member op=list`: an archive or restore done by the host
  // wins over the last ledger row.
  const hostClosed = buildReminder(root, ['child-1', 'child-2'])
  assert.match(hostClosed, /Active teammates \(2\): runner-1 \(runner; latest open item sweep-b, blocked\); writer-1 \(writer; no open item\)/)
  assert.doesNotMatch(hostClosed, /builder-1|builder-2/)
  const hostReopened = buildReminder(root, ['child-1'])
  assert.match(hostReopened, /Active teammates \(3\): builder-2 \(builder; latest open item fix-loader, in_progress\); runner-1 \(runner; latest open item sweep-b, blocked\); writer-1 \(writer; no open item\)/)
  assert.doesNotMatch(hostReopened, /builder-1/)

  // `members.jsonl` is append-only; the last row for an id wins.
  fs.appendFileSync(members, `${JSON.stringify({ id: 'child-3', name: 'runner-1', role: 'runner', archived: true })}\n`)
  fs.appendFileSync(members, `${JSON.stringify({ id: 'child-5', name: 'runner-2', role: 'runner' })}\n`)
  text = buildReminder(root)
  assert.match(text, /Active teammates \(3\): builder-1 \(builder; latest open item fix-loader, in_progress\); runner-2 \(runner; latest open item sweep-b, blocked\); writer-1 \(writer; no open item\)/)
  assert.doesNotMatch(text, /runner-1/)
})

test('a new same-day assignment is not hidden by an older active item', () => {
  const root = project()
  const team = path.join(root, '.research', 'team')
  fs.mkdirSync(team, { recursive: true })
  fs.writeFileSync(path.join(team, 'members.jsonl'), `${JSON.stringify({ id: 'child-1', name: 'builder-1', role: 'builder' })}\n`)
  upsertItem(root, { id: 'old-active', title: 'Old active work', owner: 'builder', status: 'in_progress', kind: 'gated', created: '2026-12-20T08:00:00.000Z' })
  upsertItem(root, { id: 'new-assignment', title: 'New assignment', owner: 'builder', status: 'todo', kind: 'gated', created: '2026-12-20T08:05:00.000Z' })
  // Both records carry the same calendar-day `updated` value. Creation times
  // still establish that the newly assigned todo is the latest work for the role.
  assert.equal(readItem(root, 'old-active').updated, readItem(root, 'new-assignment').updated)
  assert.match(buildReminder(root), /builder-1 \(builder; latest open item new-assignment, todo\)/)
})

test('the reminder context uses the host archive set when the service is available', () => {
  const root = project()
  const team = path.join(root, '.research', 'team')
  fs.mkdirSync(team, { recursive: true })
  const rows = [
    { id: 'child-1', name: 'builder-1', role: 'builder' },
    { id: 'child-2', name: 'builder-2', role: 'builder' }
  ]
  fs.writeFileSync(path.join(team, 'members.jsonl'), rows.map((row) => JSON.stringify(row)).join('\n') + '\n')
  const entries = []
  const ctx = {
    get: (name) => name === 'workspaceRegistry' ? { archivedSessionIds: ['child-1'] } : undefined,
    inject: (names, register) => register({ systemPrompt: { context: (entry) => entries.push(entry) } })
  }
  apply(ctx)
  const text = entries[0].text({ session: { header: { cwd: root } } })
  assert.match(text, /Active teammates \(1\): builder-2 \(builder; no open item\)/)
  assert.doesNotMatch(text, /builder-1/)
})
