/**
 * `research_migrate` moves a pre-0.4 project onto the two-root layout.
 *
 * The pre-0.4 root held a generated markdown mirror (`worklog/PLAN.md`,
 * `worklog/INDEX.md`, one card per gated item) and a generated
 * `docs/evidence.md`. For some projects those cards are the only place the
 * item body, checklist notes and evidence survived, so the migration reads them
 * as a data source, copies every original into a timestamped backup, recovers
 * bodies, and never deletes anything.
 *
 * These tests hold the contract: scan writes nothing, plan is a dry run, apply
 * needs confirm, the run is idempotent, verify compares store and report, and
 * rollback restores the captured JSON state.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const {
  SCHEMA_FILE,
  SCHEMA_VERSION,
  applyMigration,
  planMigration,
  rollbackMigration,
  scanProject,
  verifyMigration
} = await import('../plugin/migrate.js')

const BODY_MARKER = '<!-- research-worklog:body -->'

function project(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-migrate-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

/** A legacy project exactly as the pre-0.4 renderer wrote it. */
function legacyProject(t) {
  const dir = project(t)
  fs.mkdirSync(path.join(dir, 'worklog'), { recursive: true })
  fs.mkdirSync(path.join(dir, 'docs'), { recursive: true })
  fs.writeFileSync(
    path.join(dir, 'worklog', 'PLAN.md'),
    [
      '# PLAN',
      '',
      '- objective: settle the pilot question',
      '- milestone: M2 baseline',
      '- next: finish the pilot',
      '',
      '## Milestones',
      '',
      '- M1 data ready',
      '- M2 baseline',
      ''
    ].join('\n'),
    'utf8'
  )
  fs.writeFileSync(
    path.join(dir, 'worklog', 'INDEX.md'),
    [
      '| id | title | owner | status | updated | next |',
      '| --- | --- | --- | --- | --- | --- |',
      '| t-pilot | Pilot gate | builder | in_review | 2026-11-02 | await review |',
      '| t-old | Old gate | lead | done | 2026-10-01 | — |',
      '| bad id! | Broken row | | todo | | |',
      ''
    ].join('\n'),
    'utf8'
  )
  fs.writeFileSync(
    path.join(dir, 'worklog', 't-pilot.md'),
    [
      '# t-pilot — Pilot gate',
      '',
      '- owner: builder',
      '- status: in_review',
      '- updated: 2026-11-02',
      '- next: await review',
      '',
      '## Current state',
      '',
      'the pilot ran on one seed',
      '',
      '## Checklist',
      '',
      '- [x] pilot ran — one seed, 0.71 F1',
      '- [ ] second seed — blocked on data',
      '',
      '## Evidence',
      '',
      '- reports/pilot.md',
      '',
      '## Architecture cards',
      '',
      '- pipeline',
      '',
      BODY_MARKER,
      '',
      '## Decision log',
      '',
      'dropped variant C because it had no effect.',
      ''
    ].join('\n'),
    'utf8'
  )
  fs.writeFileSync(
    path.join(dir, 'docs', 'evidence.md'),
    [
      '| claim | source | locator | strength | recorded |',
      '| --- | --- | --- | --- | --- |',
      '| paired ECG raises AUC | doi:10.1/x | Table 3 | moderate | 2026-11-02 |',
      ''
    ].join('\n'),
    'utf8'
  )
  return dir
}

test('scan reports the legacy layout and writes nothing', (t) => {
  const dir = legacyProject(t)
  const before = fs.readdirSync(dir).sort()
  const scan = scanProject(dir)
  assert.equal(scan.schemaVersion, 0)
  assert.equal(scan.migratesTo, SCHEMA_VERSION)
  assert.equal(scan.needsMigration, true)
  assert.equal(scan.legacy.plan, true)
  assert.equal(scan.legacy.index, true)
  assert.equal(scan.legacy.indexRows, 3)
  assert.equal(scan.legacy.cards, 1)
  assert.equal(scan.legacy.evidenceView, true)
  assert.equal(scan.legacy.evidenceRows, 1)
  assert.equal(scan.state.items, 0)
  assert.deepEqual(fs.readdirSync(dir).sort(), before)
})

test('plan is a dry run that maps ids, titles and bodies and never writes', (t) => {
  const dir = legacyProject(t)
  const plan = planMigration(dir)
  assert.equal(plan.changes.items, 2)
  assert.equal(plan.changes.evidence, 1)
  assert.equal(plan.changes.bodies, 1)
  assert.equal(plan.changes.skipped, 1)
  assert.equal(plan.plan.objective, 'settle the pilot question')
  assert.deepEqual(plan.plan.milestones, ['M1 data ready', 'M2 baseline'])

  const pilot = plan.items.find((item) => item.id === 't-pilot')
  assert.equal(pilot.title, 'Pilot gate')
  assert.equal(pilot.owner, 'builder')
  assert.equal(pilot.status, 'in_review')
  assert.equal(pilot.summary, 'the pilot ran on one seed')
  assert.deepEqual(pilot.checklist, [
    { text: 'pilot ran', done: true, note: 'one seed, 0.71 F1' },
    { text: 'second seed', done: false, note: 'blocked on data' }
  ])
  assert.deepEqual(pilot.evidence, ['reports/pilot.md'])
  assert.deepEqual(pilot.architectures, ['pipeline'])
  assert.match(pilot.body, /dropped variant C/)
  assert.equal(pilot.source, 'worklog/t-pilot.md')

  assert.deepEqual(plan.skipped.map((entry) => entry.file), ['worklog/INDEX.md'])
  assert.match(plan.skipped[0].reason, /not a valid work item id/)
  assert.deepEqual(
    plan.legacyFiles,
    ['worklog/PLAN.md', 'worklog/INDEX.md', 'docs/evidence.md', 'worklog/t-pilot.md']
  )
  // No item, plan, evidence or schema file exists yet.
  assert.equal(fs.existsSync(path.join(dir, '.research')), false)
})

test('apply refuses to run without confirm', (t) => {
  const dir = legacyProject(t)
  assert.match(applyMigration(dir, {}).error, /confirm: true/)
  assert.equal(fs.existsSync(path.join(dir, '.research')), false)
})

test('apply backs up every original, imports bodies and evidence, and is idempotent', (t) => {
  const dir = legacyProject(t)
  const result = applyMigration(dir, { confirm: true })
  assert.equal(result.error, undefined)
  assert.equal(result.migrated, true)
  assert.equal(result.report.imported.items, 2)
  assert.equal(result.report.imported.evidence, 1)
  assert.equal(result.report.imported.plan, true)

  const plan = JSON.parse(fs.readFileSync(path.join(dir, '.research', 'worklog', 'plan.json'), 'utf8'))
  assert.equal(plan.objective, 'settle the pilot question')

  const item = JSON.parse(fs.readFileSync(path.join(dir, '.research', 'worklog', 'items', 't-pilot.json'), 'utf8'))
  assert.equal(item.kind, 'gated')
  assert.equal(item.status, 'in_review')
  assert.equal(item.title, 'Pilot gate')
  assert.equal(item.checklist[0].note, 'one seed, 0.71 F1')
  assert.match(item.body, /dropped variant C/)
  assert.equal(item.migratedFrom, 'worklog/t-pilot.md')

  // The body is kept in JSON, and the legacy card is untouched.
  assert.ok(fs.existsSync(path.join(dir, 'worklog', 't-pilot.md')))

  const backup = path.join(dir, result.report.backup)
  assert.ok(fs.existsSync(path.join(backup, 'worklog', 't-pilot.md')))
  assert.ok(fs.existsSync(path.join(backup, 'worklog', 'INDEX.md')))
  assert.ok(fs.existsSync(path.join(backup, 'docs', 'evidence.md')))
  assert.ok(fs.existsSync(path.join(dir, '.research', 'schema.json')))
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, '.research', 'schema.json'), 'utf8')).schemaVersion, SCHEMA_VERSION)

  const evidence = fs.readFileSync(path.join(dir, '.research', 'evidence.jsonl'), 'utf8').trim().split(/\r?\n/)
  assert.equal(evidence.length, 1)
  assert.match(evidence[0], /paired ECG raises AUC/)

  // A second run finds nothing left to import and duplicates nothing.
  const again = applyMigration(dir, { confirm: true })
  assert.equal(again.migrated, false)
  assert.equal(fs.readFileSync(path.join(dir, '.research', 'evidence.jsonl'), 'utf8').trim().split(/\r?\n/).length, 1)
})

test('apply keeps an existing JSON record and reports the skipped legacy row', (t) => {
  const dir = legacyProject(t)
  fs.mkdirSync(path.join(dir, '.research', 'worklog', 'items'), { recursive: true })
  fs.writeFileSync(
    path.join(dir, '.research', 'worklog', 'items', 't-pilot.json'),
    JSON.stringify({ id: 't-pilot', title: 'Pilot gate (edited)', owner: 'builder', status: 'in_progress', kind: 'gated', next: '' }),
    'utf8'
  )
  const plan = planMigration(dir)
  assert.equal(plan.items.some((item) => item.id === 't-pilot'), false)
  assert.ok(plan.skipped.some((entry) => entry.reason.includes('already exists')))

  const result = applyMigration(dir, { confirm: true })
  assert.equal(result.migrated, true)
  const kept = JSON.parse(fs.readFileSync(path.join(dir, '.research', 'worklog', 'items', 't-pilot.json'), 'utf8'))
  assert.equal(kept.title, 'Pilot gate (edited)')
  assert.equal(kept.status, 'in_progress')
  assert.equal(kept.migratedFrom, undefined)
})

test('verify compares the store with the report and rollback restores the captured state', (t) => {
  const dir = legacyProject(t)
  const applied = applyMigration(dir, { confirm: true })
  const verified = verifyMigration(dir)
  assert.equal(verified.ok, true)
  assert.equal(verified.problems.length, 0)
  assert.equal(verified.migratedItems, 2)
  assert.equal(verified.bodies, 1)
  assert.equal(verified.expected.items, 2)

  const refused = rollbackMigration(dir, {})
  assert.match(refused.error, /confirm: true/)
  const rolled = rollbackMigration(dir, { confirm: true, backup: applied.report.backup.split('/').pop() })
  assert.equal(rolled.rolledBack, true)
  assert.equal(fs.existsSync(path.join(dir, '.research', 'schema.json')), false)
  assert.equal(fs.existsSync(path.join(dir, '.research', 'migration-report.json')), false)
  assert.equal(fs.existsSync(path.join(dir, '.research', 'worklog', 'items', 't-pilot.json')), false)
  // The originals were never moved, so every legacy file is still in place.
  assert.ok(fs.existsSync(path.join(dir, 'worklog', 't-pilot.md')))
  assert.ok(fs.existsSync(path.join(dir, 'worklog', 'PLAN.md')))

  const after = scanProject(dir)
  assert.equal(after.schemaVersion, 0)
  assert.equal(after.state.items, 0)
})

test('a project with no legacy layout scans as current and needs no run', (t) => {
  const dir = project(t)
  fs.mkdirSync(path.join(dir, '.research', 'worklog'), { recursive: true })
  fs.writeFileSync(path.join(dir, '.research', 'schema.json'), JSON.stringify({ schemaVersion: SCHEMA_VERSION }), 'utf8')
  fs.writeFileSync(path.join(dir, '.research', 'worklog', 'plan.json'), JSON.stringify({ objective: 'x' }), 'utf8')
  const scan = scanProject(dir)
  assert.equal(scan.needsMigration, false)
  assert.equal(scan.schemaVersion, SCHEMA_VERSION)
  assert.deepEqual(scan.strayTopLevel, [])
  const applied = applyMigration(dir, { confirm: true })
  assert.equal(applied.migrated, false)
})

test('top-level paper, figures and reports are reported but never moved', (t) => {
  const dir = legacyProject(t)
  for (const name of ['paper', 'figures', 'reports']) {
    fs.mkdirSync(path.join(dir, name), { recursive: true })
    fs.writeFileSync(path.join(dir, name, 'keep.md'), name, 'utf8')
  }
  const scan = scanProject(dir)
  assert.deepEqual(scan.strayTopLevel, ['figures', 'paper', 'reports'])
  assert.ok(scan.risks.some((risk) => risk.includes('stays where it is')))

  applyMigration(dir, { confirm: true })
  for (const name of ['paper', 'figures', 'reports']) {
    assert.equal(fs.readFileSync(path.join(dir, name, 'keep.md'), 'utf8'), name)
  }
})
