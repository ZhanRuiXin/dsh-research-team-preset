import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { readItem, upsertItem, worklogDirs } from '../plugin/worklog.js'
import { createHealthReader, memberHealth, recordAssessment } from '../plugin/member-health.js'

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-health-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  return root
}

const builder = { id: '../child/1', name: 'builder-1', role: 'builder', status: 'inactive' }
const runner = { id: 'r', name: 'runner-1', role: 'runner', status: 'inactive' }
const change = { phaseEnded: true, relation: 'new' }

test('no observations means keep, without creating state or inventing telemetry', t => {
  const root = project(t)
  assert.deepEqual(memberHealth(root, builder), { level: 'keep', reasons: [], activeItems: 0, runningRuns: 0, queuedRuns: 0 })
  assert.deepEqual(fs.readdirSync(root), [])
})

test('pressure is advisory, repeated breakdowns favor replacement, live and unsaved work take priority', t => {
  const health = createHealthReader(project(t))
  for (const [input, reason] of [[{ contextPressure: true }, 'context_pressure'], [{ compactions: 2 }, 'repeated_compactions']]) {
    assert.equal(health(builder, input).level, 'review')
    assert.deepEqual(health(builder, input).reasons, [reason])
  }
  assert.equal(health(builder, { failures: 1, violations: 1, compactions: 1 }).level, 'keep')
  for (const [input, reason] of [[{ failures: 2 }, 'repeated_failures'], [{ violations: 2 }, 'repeated_violations'], [{ lostContext: true }, 'lost_context']]) {
    assert.equal(health(builder, input).level, 'reset')
    assert.deepEqual(health(builder, input).reasons, [reason])
    assert.equal(health({ ...builder, status: 'running' }, input).level, 'hold')
    assert.equal(health(builder, { ...input, unsaved: true, handoff: 'notes' }).level, 'hold')
  }
})

test('independence is specific to reviews and phase switches preserve operational continuity', t => {
  const health = createHealthReader(project(t))
  for (const role of ['advisor', 'reviewer', 'data', 'runner', 'designer', 'researcher', 'builder', 'writer']) {
    const member = { ...builder, role }
    assert.equal(health(member, { independent: true }).level, ['advisor', 'reviewer'].includes(role) ? 'reset' : 'keep')
    assert.equal(health(member, change).level, ['data', 'runner'].includes(role) ? 'review' : 'reset')
    assert.equal(health(member, { phaseEnded: true, relation: 'related' }).level, 'keep')
    assert.equal(health(member, { relation: 'new' }).level, 'keep')
  }
})

test('snapshots replace, never leak to another member or project, and corrupt state blocks reset', t => {
  const root = project(t)
  const first = recordAssessment(root, builder, { unsaved: true, lastOutput: 'saved summary' })
  assert.ok(Date.parse(first.assessedAt))
  assert.deepEqual(memberHealth(root, builder), first)
  assert.equal(memberHealth(root, { ...builder, id: '2' }).level, 'keep')
  assert.equal(memberHealth(project(t), builder).level, 'keep')
  for (const input of [{ failures: -1 }, { violations: 1.5 }, { relation: 'unknown' }, { handoff: true }, { unsaved: 'false' }]) {
    assert.throws(() => recordAssessment(root, builder, input), TypeError)
  }
  assert.deepEqual(memberHealth(root, builder), first)
  const next = recordAssessment(root, builder, change)
  assert.equal(next.level, 'reset')
  assert.equal(next.lastOutput, undefined)
  const dir = path.join(root, '.research', 'team', 'health')
  const files = fs.readdirSync(dir)
  assert.equal(files.length, 1)
  assert.match(files[0], /^[a-f0-9]{64}\.json$/)
  for (const bad of ['{', '{}', 'null']) {
    fs.writeFileSync(path.join(dir, files[0]), bad)
    const health = memberHealth(root, builder, { lostContext: true })
    assert.equal(health.level, 'hold')
    assert.ok(health.reasons.includes('invalid_record'))
  }
})

test('explicit item covers only that current owner, item and revision; recorded handoffs expire on change', t => {
  const root = project(t)
  const row = { id: 't-train', title: 'Train', owner: 'builder', status: 'in_progress', next: 'Check', evidence: ['log'] }
  upsertItem(root, row)
  const item = readItem(root, row.id)
  assert.equal(memberHealth(root, builder).level, 'hold')
  assert.equal(memberHealth(root, builder, { item }).level, 'keep')
  assert.equal(memberHealth(root, builder, { item: { ...item, owner: 'data' } }).level, 'hold')
  assert.equal(memberHealth(root, builder, { handoff: '  ' }).level, 'hold')
  assert.equal(recordAssessment(root, builder, { handoff: 'See training log', lostContext: true }).level, 'reset')
  upsertItem(root, { ...row, next: 'Re-run' })
  const stale = memberHealth(root, builder, { item })
  assert.equal(stale.level, 'hold')
  assert.ok(stale.reasons.includes('stale_handoff'))
  upsertItem(root, { ...row, id: 't-review', owner: builder.name, status: 'in_review' })
  const two = memberHealth(root, builder, { item: readItem(root, row.id) })
  assert.equal(two.activeItems, 2)
  assert.equal(two.level, 'hold')
  assert.equal(memberHealth(root, runner).activeItems, 0)
  fs.writeFileSync(path.join(worklogDirs(root).items, 'bad.json'), '{')
  assert.equal(memberHealth(root, runner).level, 'hold')
})

test('a runner may hand off a queue, never active experiments or a changed queue', t => {
  const root = project(t)
  const dir = path.join(root, 'runs', 'trial')
  fs.mkdirSync(dir, { recursive: true })
  const manifest = value => fs.writeFileSync(path.join(dir, 'manifest.json'), value)
  manifest('{"state":"planned"}')
  assert.equal(memberHealth(root, runner).level, 'hold')
  assert.equal(memberHealth(root, builder).level, 'keep')
  assert.equal(recordAssessment(root, runner, { handoff: 'trial: see manifest' }).level, 'keep')
  manifest('{"state":"approved"}')
  assert.equal(memberHealth(root, runner).queuedRuns, 1)
  assert.equal(memberHealth(root, runner).level, 'hold')
  manifest('{"status":"running"}')
  const live = memberHealth(root, runner, { handoff: 'trial: started' })
  assert.equal(live.runningRuns, 1)
  assert.equal(live.level, 'hold')
  assert.ok(live.reasons.includes('running_runs'))
  manifest('{"state":"completed"}')
  assert.equal(memberHealth(root, runner).level, 'keep')
  manifest('{')
  assert.equal(memberHealth(root, runner).level, 'hold')
})

test('a damaged active owner cannot be mistaken for an unassigned item', t => {
  const root = project(t)
  const dir = worklogDirs(root).items
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'bad.json'), JSON.stringify({ id: 'bad', status: 'in_progress', owner: ['builder'] }))
  assert.equal(memberHealth(root, builder, change).level, 'hold')
})

test('failed replacement leaves the previous assessment intact and removes the temporary file', t => {
  const root = project(t)
  const prior = recordAssessment(root, builder, { unsaved: true })
  const rename = t.mock.method(fs, 'renameSync', () => { throw new Error('write interrupted') })
  assert.throws(() => recordAssessment(root, builder, change), /write interrupted/)
  rename.mock.restore()
  assert.deepEqual(memberHealth(root, builder), prior)
  assert.equal(fs.readdirSync(path.join(root, '.research', 'team', 'health')).length, 1)
})
