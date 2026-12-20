import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { buildReminder, reminderFor } from '../plugin/reminder.js'
import { recordAssessment } from '../plugin/member-health.js'

test('Lead assesses each role before replacement and checks the roster after failure', () => {
  const lead = fs.readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const roster = lead.split('## Building and running the roster')[1].split('When advising on routes')[0]
  assert.ok(roster.includes('research_team_member op=assess'))
  for (const field of ['relation', 'phaseEnded', 'contextPressure', 'compactions', 'failures', 'violations', 'lostContext', 'independent', 'unsaved', 'lastOutput', 'handoff']) {
    assert.ok(roster.includes('`' + field + '`'), field)
  }
  for (const role of ['advisor', 'designer', 'researcher', 'data', 'builder', 'runner', 'reviewer', 'writer']) {
    assert.match(roster, new RegExp(`\\b${role}\\b`))
  }
  assert.match(roster, /reset fails[^.]*op=list/i)
})

function project(t, member) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-lifecycle-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const dir = path.join(root, '.research', 'team')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'members.jsonl'), JSON.stringify(member) + '\n')
  return root
}

test('a Lead does not address a different team in the same project', t => {
  const cwd = project(t,{id:'child',leadId:'first',name:'builder-1',role:'builder'})
  const text = id => reminderFor({}, {session:{id,header:{cwd}}})
  assert.match(text('first'),/builder-1/)
  assert.doesNotMatch(text('second'),/builder-1/)
})

test('only live agent status establishes running, not a stale member record', t => {
  const root = project(t, { id: 'child-1', name: 'builder-1', role: 'builder', status: 'running' })
  const assembly = { session: { header: { cwd: root } } }
  const ctx = { agents: { get: id => id === 'child-1' ? { status: 'running' } : undefined } }
  assert.match(reminderFor(ctx, assembly), /builder-1: hold \(running\)/)
  assert.doesNotMatch(buildReminder(root), /hold \(running\)/)
  assert.doesNotMatch(reminderFor({ ...ctx, workspaceRegistry: { archivedSessionIds: ['child-1'] } }, assembly), /builder-1/)
})

test('an active training run protects its runner even between agent turns', t => {
  const root = project(t, { id: 'child-2', name: 'runner-1', role: 'runner' })
  const dir = path.join(root, 'runs', 'train')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ status: 'running' }))
  assert.match(buildReminder(root), /runner-1: hold \(running_runs\)/)
})

test('a new assessment replaces advice without injecting member prose', t => {
  const member = { id: 'child-3', name: 'writer-1', role: 'writer', status: 'inactive' }
  const root = project(t, member)
  assert.doesNotMatch(buildReminder(root), /Member advice/)
  recordAssessment(root, member, { lostContext: true, lastOutput: 'private draft', handoff: 'private notes' })
  const reminder = buildReminder(root)
  assert.match(reminder, /writer-1: reset \(lost_context\)/)
  assert.doesNotMatch(reminder, /private/)
  recordAssessment(root, member, { contextPressure: true })
  assert.match(buildReminder(root), /writer-1: review \(context_pressure\)/)
})
