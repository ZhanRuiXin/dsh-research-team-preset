/**
 * The worklog store: JSON is the machine state, PROGRESS.md is the append-only
 * narrative, and no generated PLAN/INDEX/card/evidence mirror exists. These
 * tests hold the parts tools depend on: status rules, claim ownership, the
 * progress log, and the append-only logs.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const {
  appendDecision,
  appendEvidence,
  appendProgress,
  claimItem,
  decideItem,
  gateItem,
  listActivity,
  listDecisions,
  listEvidence,
  listItems,
  readDesign,
  readItem,
  readPlan,
  readProgress,
  readWorklogSettings,
  saveDesign,
  upsertItem,
  writeWorklogSettings
} = await import('../plugin/worklog.js')

function project(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-store-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('an item moves through todo, claim and gate and leaves no markdown mirror', (t) => {
  const dir = project(t)
  const created = upsertItem(dir, { id: 't-gate1', title: 'Pilot gate', owner: 'builder', next: 'run the pilot' })
  assert.equal(created.created, true)
  assert.equal(created.item.status, 'todo')

  const claimed = claimItem(dir, { id: 't-gate1', owner: 'builder' })
  assert.equal(claimed.item.owner, 'builder')
  assert.equal(claimed.item.status, 'in_progress')

  const gated = gateItem(dir, {
    id: 't-gate1',
    summary: 'pilot finished',
    base: 'aaa111',
    head: 'bbb222',
    evidence: ['reports/pilot.md'],
    checklist: [{ text: 'pilot ran', done: true, note: 'one seed' }]
  })
  assert.equal(gated.item.status, 'in_review')
  assert.equal(gated.item.head, 'bbb222')

  // The store is the only copy: nothing is rendered next to it.
  assert.equal(fs.existsSync(path.join(dir, 'worklog')), false)
  assert.equal(fs.existsSync(path.join(dir, 'docs')), false)
  const item = JSON.parse(fs.readFileSync(path.join(dir, '.research', 'worklog', 'items', 't-gate1.json'), 'utf8'))
  assert.equal(item.status, 'in_review')
  assert.equal(item.checklist[0].note, 'one seed')
  assert.deepEqual(item.evidence, ['reports/pilot.md'])
})

test('claim refuses to take over another owner', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 'task-1', title: 'step', owner: 'data', status: 'in_progress', kind: 'gated' })
  const result = claimItem(dir, { id: 'task-1', owner: 'builder' })
  assert.match(result.error, /owned by data/)
})

test('claim refuses a todo item that is already assigned to another owner', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 'task-todo', title: 'assigned but not started', owner: 'builder', kind: 'gated' })
  const result = claimItem(dir, { id: 'task-todo', owner: 'data' })
  assert.match(result.error, /owned by builder/)
  assert.equal(result.error.includes('todo'), true)
})

test('claiming a step starts its still-todo parent', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-parent', title: 'Parent gate', owner: 'lead', status: 'todo', kind: 'gated' })
  upsertItem(dir, { id: 's-step', title: 'Step one', owner: 'builder', status: 'todo', kind: 'internal', parent: 't-parent' })
  const claimed = claimItem(dir, { id: 's-step', owner: 'builder' })
  assert.equal(claimed.error, undefined)
  assert.equal(claimed.item.status, 'in_progress')
  const parent = readItem(dir, 't-parent')
  assert.equal(parent.status, 'in_progress')
  assert.equal(parent.owner, 'lead')
})

test('the Lead can claim only its own integration work, never a specialist item', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 'integration', title: 'assemble the report', kind: 'gated' })
  const claimed = claimItem(dir, { id: 'integration', owner: 'lead', actor: 'lead' })
  assert.equal(claimed.error, undefined)
  assert.equal(claimed.item.status, 'in_progress')

  upsertItem(dir, { id: 'build', title: 'fix the runner', owner: 'builder', kind: 'gated' })
  const byRole = claimItem(dir, { id: 'build', owner: 'builder', actor: 'lead' })
  assert.match(byRole.error, /Lead may only claim/)

  const asOwner = claimItem(dir, { id: 'build', owner: 'data', actor: 'lead' })
  assert.match(asOwner.error, /owned by builder/)

  const unowned = upsertItem(dir, { id: 'unowned', title: 'needs an owner', kind: 'gated' })
  const asBuilder = claimItem(dir, { id: 'unowned', owner: 'builder', actor: 'lead' })
  assert.match(asBuilder.error, /Lead may only claim/)
  assert.equal(unowned.item.owner, '')
})

test('a gated item is accepted by the user only, and unknown statuses are rejected', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-gate9', title: 'checkpoint' })
  assert.match(upsertItem(dir, { id: 't-gate9', status: 'done', by: 'user' }).error, /cannot move "t-gate9" from todo to done/)
  const gated = gateItem(dir, { id: 't-gate9', evidence: ['reports/step.md'] })
  assert.equal(gated.item.status, 'in_review')
  assert.match(upsertItem(dir, { id: 't-gate9', status: 'done' }).error, /done belongs to the user/)
  const accepted = upsertItem(dir, { id: 't-gate9', status: 'done', by: 'user' })
  assert.equal(accepted.item.status, 'done')
  assert.match(upsertItem(dir, { id: 't-gate9', status: 'finished' }).error, /status must be one of/)
})

test('canceled is the owner\'s call and can carry a reason', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 'task-7', title: 'probe', status: 'in_progress', kind: 'gated' })
  const canceled = upsertItem(dir, { id: 'task-7', status: 'canceled', reason: 'superseded by task-8' })
  assert.equal(canceled.item.status, 'canceled')
  assert.equal(canceled.item.reason, 'superseded by task-8')
  upsertItem(dir, { id: 'task-8', title: 'probe two', status: 'in_progress', kind: 'gated' })
  const dropped = upsertItem(dir, { id: 'task-8', status: 'canceled' })
  assert.equal(dropped.item.status, 'canceled')
  assert.equal(dropped.item.reason, '')
})

test('the panel does not accept an internal step', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-panel-step', title: 'Load data', kind: 'gated', status: 'in_progress' })
  upsertItem(dir, {
    id: 's1',
    title: 'Load the sample',
    kind: 'internal',
    parent: 't-panel-step',
    status: 'in_progress'
  })
  const review = upsertItem(dir, { id: 's1', title: 'Load the sample', kind: 'internal', parent: 't-panel-step', status: 'in_review' })
  assert.equal(review.error, undefined)
  const refused = decideItem(dir, { id: 's1', decision: 'accept' })
  assert.match(refused.error, /step inside "t-panel-step"/)
  assert.equal(readItem(dir, 's1').status, 'in_review')
  const closed = upsertItem(dir, {
    id: 's1',
    title: 'Load the sample',
    kind: 'internal',
    parent: 't-panel-step',
    status: 'done',
    by: 'data'
  })
  assert.equal(closed.item.status, 'done')
})

test('an item does not enter review while its steps are open', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-parent', title: 'Parent', status: 'in_progress' })
  upsertItem(dir, { id: 'step-a', title: 'Step', kind: 'internal', parent: 't-parent', status: 'in_progress' })
  const refused = upsertItem(dir, { id: 't-parent', status: 'in_review' })
  assert.match(refused.error, /still has 1 open step/)
  assert.equal(readItem(dir, 't-parent').status, 'in_progress')
  upsertItem(dir, { id: 'step-a', status: 'in_review' })
  upsertItem(dir, { id: 'step-a', status: 'done' })
  const ok = upsertItem(dir, { id: 't-parent', status: 'in_review' })
  assert.equal(ok.error, undefined)
  assert.equal(ok.item.status, 'in_review')
})

test('adding an open step returns a gate in review to in progress', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-review', title: 'Gate in review', kind: 'gated', status: 'in_progress' })
  upsertItem(dir, { id: 't-review', status: 'in_review', evidence: ['reports/review.md'] })

  const added = upsertItem(dir, { id: 's-followup', title: 'Follow-up', kind: 'internal', parent: 't-review' })
  assert.equal(added.error, undefined)
  assert.equal(added.item.status, 'todo')
  assert.equal(added.reopened.id, 't-review')
  assert.equal(added.reopened.status, 'in_progress')

  const parent = readItem(dir, 't-review')
  assert.equal(parent.status, 'in_progress')
  assert.equal(parent.history.at(-1).from, 'in_review')
  assert.equal(parent.history.at(-1).to, 'in_progress')
  // The review now waits for the new step, so the old evidence cannot close it.
  assert.match(upsertItem(dir, { id: 't-review', status: 'in_review' }).error, /still has 1 open step/)
})

test('moving an open step into a gate in review returns that gate to in progress', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-source', title: 'Source gate', kind: 'gated', status: 'in_progress' })
  upsertItem(dir, { id: 's-move', title: 'Moved step', kind: 'internal', parent: 't-source', status: 'in_progress' })
  upsertItem(dir, { id: 't-target', title: 'Target gate', kind: 'gated', status: 'in_progress' })
  upsertItem(dir, { id: 't-target', status: 'in_review', evidence: ['reports/target.md'] })

  const moved = upsertItem(dir, { id: 's-move', parent: 't-target' })
  assert.equal(moved.error, undefined)
  assert.equal(moved.item.parent, 't-target')
  assert.equal(moved.reopened.id, 't-target')
  assert.equal(readItem(dir, 't-target').status, 'in_progress')
  assert.equal(readItem(dir, 't-source').status, 'in_progress')
})

test('a closed item refuses new open steps', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-done', title: 'Accepted gate', kind: 'gated', status: 'in_progress' })
  upsertItem(dir, { id: 't-done', status: 'in_review', evidence: ['reports/done.md'] })
  const accepted = decideItem(dir, { id: 't-done', decision: 'accept' })
  assert.equal(accepted.item.status, 'done')
  assert.match(
    upsertItem(dir, { id: 's-after-done', title: 'Late step', kind: 'internal', parent: 't-done' }).error,
    /"t-done" is done; a closed work item cannot take an open step/
  )

  upsertItem(dir, { id: 't-canceled', title: 'Canceled gate', kind: 'gated' })
  upsertItem(dir, { id: 't-canceled', status: 'canceled' })
  assert.match(
    upsertItem(dir, { id: 's-after-cancel', title: 'Late step', kind: 'internal', parent: 't-canceled' }).error,
    /"t-canceled" is canceled; a closed work item cannot take an open step/
  )
})

test('the panel refuses to accept an item with an open step', (t) => {
  const dir = project(t)
  const items = path.join(dir, '.research', 'worklog', 'items')
  fs.mkdirSync(items, { recursive: true })
  fs.writeFileSync(
    path.join(items, 't-legacy.json'),
    JSON.stringify({ id: 't-legacy', title: 'Legacy review', kind: 'gated', status: 'in_review' }),
    'utf8'
  )
  fs.writeFileSync(
    path.join(items, 's-legacy.json'),
    JSON.stringify({ id: 's-legacy', title: 'Legacy step', kind: 'internal', parent: 't-legacy', status: 'todo' }),
    'utf8'
  )
  const refused = decideItem(dir, { id: 't-legacy', decision: 'accept' })
  assert.match(refused.error, /still has 1 open step/)
  const returned = decideItem(dir, { id: 't-legacy', decision: 'return' })
  assert.equal(returned.item.status, 'in_progress')
})

test('a step inside an item is accepted with its parent, not on its own', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-parent', title: 'Parent', status: 'in_progress' })
  upsertItem(dir, { id: 'child-1', title: 'A step', kind: 'internal', parent: 't-parent', status: 'in_progress' })
  upsertItem(dir, { id: 'child-1', title: 'A step', kind: 'internal', parent: 't-parent', status: 'in_review' })
  const refused = decideItem(dir, { id: 'child-1', decision: 'accept' })
  assert.match(refused.error, /step inside "t-parent"/)
  assert.equal(readItem(dir, 'child-1').status, 'in_review')
})

test('an internal step closes itself with done', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-step-parent', title: 'Parent gate', kind: 'gated', status: 'in_progress' })
  upsertItem(dir, { id: 'task-2', title: 'step', kind: 'internal', parent: 't-step-parent', status: 'in_progress' })
  const review = upsertItem(dir, { id: 'task-2', status: 'in_review' })
  assert.equal(review.item.status, 'in_review')
  const closed = upsertItem(dir, { id: 'task-2', status: 'done' })
  assert.equal(closed.item.status, 'done')
  assert.equal(closed.item.history.at(-1).to, 'done')
})

test('status moves follow the transition table and leave a history', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-task5-parent', title: 'Parent gate', kind: 'gated' })
  upsertItem(dir, { id: 'task-5', title: 'step', kind: 'internal', parent: 't-task5-parent' })
  assert.match(upsertItem(dir, { id: 'task-5', status: 'blocked' }).error, /blocked needs a reason/)
  const blocked = upsertItem(dir, { id: 'task-5', status: 'blocked', blocked: 'waiting for the data sample' })
  assert.equal(blocked.item.status, 'blocked')
  assert.match(upsertItem(dir, { id: 'task-5', status: 'in_review' }).error, /cannot move "task-5" from blocked to in_review/)
  const running = upsertItem(dir, { id: 'task-5', status: 'in_progress' })
  assert.equal(running.item.status, 'in_progress')
  assert.deepEqual(running.item.history.map((entry) => `${entry.from}->${entry.to}`), ['todo->blocked', 'blocked->in_progress'])
  assert.match(upsertItem(dir, { id: 'task-5', status: 'done', by: 'user' }).error, /cannot move "task-5" from in_progress to done/)
})

test('a gate refuses to run without evidence', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-gate2', title: 'Gate', owner: 'lead', status: 'in_progress' })
  assert.match(gateItem(dir, { id: 't-gate2' }).error, /a gate needs evidence/)
  const ok = gateItem(dir, { id: 't-gate2', checklist: [{ text: 'ran', done: true, note: 'seed 42' }] })
  assert.equal(ok.item.status, 'in_review')
})

test('decisions and evidence stay in their append-only logs with no markdown render', (t) => {
  const dir = project(t)
  appendDecision(dir, { decision: 'drop variant C', reason: 'no effect', commit: 'abc1234' })
  appendDecision(dir, { decision: 'keep the pilot' })
  const decisions = listDecisions(dir)
  assert.equal(decisions.length, 2)
  assert.equal(decisions[1].decision, 'keep the pilot')
  assert.match(fs.readFileSync(path.join(dir, '.research', 'decisions.jsonl'), 'utf8'), /drop variant C/)

  appendEvidence(dir, { claim: 'paired ECG raises AUC', source: 'doi:10.1/x', locator: 'Table 3', strength: 'moderate' })
  assert.equal(listEvidence(dir).length, 1)
  const evidence = fs.readFileSync(path.join(dir, '.research', 'evidence.jsonl'), 'utf8')
  assert.match(evidence, /paired ECG raises AUC/)
  assert.match(evidence, /Table 3/)
  assert.equal(fs.existsSync(path.join(dir, 'worklog')), false)
  assert.equal(fs.existsSync(path.join(dir, 'docs')), false)
})

test('the progress log appends English lines and reads back its tail', (t) => {
  const dir = project(t)
  assert.deepEqual(readProgress(dir), [])
  assert.match(appendProgress(dir, { note: '   ' }).error, /note is required/)

  const first = appendProgress(dir, { note: 'read the baseline paper', by: 'researcher' })
  assert.equal(first.entry.by, 'researcher')
  assert.equal(first.entry.item, '')
  appendProgress(dir, { note: 'ran the pilot', item: 't-gate1', by: 'builder' })
  const file = fs.readFileSync(path.join(dir, '.research', 'worklog', 'PROGRESS.md'), 'utf8')
  assert.match(file, /^# Progress/)
  assert.match(file, /never rewritten/)
  assert.match(file, /- .* · team · researcher · read the baseline paper/)
  assert.match(file, /- .* · t-gate1 · builder · ran the pilot/)

  const tail = readProgress(dir, 1)
  assert.equal(tail.length, 1)
  assert.match(tail[0], /ran the pilot/)
  // Appending never rewrites earlier lines: the header and the first entry stay.
  appendProgress(dir, { note: 'third' })
  const after = fs.readFileSync(path.join(dir, '.research', 'worklog', 'PROGRESS.md'), 'utf8')
  assert.equal(after.split('- ').length - 1, 3)
  assert.match(after, /read the baseline paper/)
  assert.equal(readProgress(dir, 0).length, 3)
})

test('design records keep their machine fields and create the document once', (t) => {
  const dir = project(t)
  const saved = saveDesign(dir, {
    id: 'anchor-migration',
    title: 'Anchor migration',
    question: 'does R-peak timing transfer across leads?',
    hypotheses: ['timing transfers', 'amplitude does not'],
    metrics: ['F1'],
    budget: '40 GPU-hours'
  })
  assert.equal(saved.status, 'draft')
  assert.match(fs.readFileSync(path.join(dir, 'docs', 'design', 'anchor-migration.md'), 'utf8'), /## Question/)

  const updated = saveDesign(dir, { id: 'anchor-migration', status: 'active' })
  assert.equal(updated.question, 'does R-peak timing transfer across leads?')
  assert.equal(updated.status, 'active')
  assert.equal(readDesign(dir, 'anchor-migration').metrics[0], 'F1')
})

test('items list in status order and a legacy markdown store is not read as state', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 'task-3', title: 'todo one', kind: 'gated' })
  upsertItem(dir, { id: 'task-4', title: 'running one', owner: 'lead', status: 'in_progress', kind: 'gated' })
  const ids = listItems(dir).map((item) => item.id)
  assert.deepEqual(ids, ['task-4', 'task-3'])

  // A pre-0.4 project is migrated by research_migrate, not read implicitly:
  // without the JSON store the list is empty instead of a lossy INDEX read.
  const legacy = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-legacy-'))
  t.after(() => fs.rmSync(legacy, { recursive: true, force: true }))
  fs.mkdirSync(path.join(legacy, 'worklog'), { recursive: true })
  fs.writeFileSync(
    path.join(legacy, 'worklog', 'INDEX.md'),
    '| id | title | owner | status | updated | next |\n| --- | --- | --- | --- | --- | --- |\n| t-old | old gate | lead | blocked | 2026-10-01 | unblock |\n',
    'utf8'
  )
  assert.deepEqual(listItems(legacy), [])
  assert.deepEqual(readPlan(legacy), { objective: '', milestone: '', milestones: [], next: '', updated: '' })
})

test('only the user accepts a gated item, and a return sends it back with the reason', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-accept', title: 'Acceptance', owner: 'builder' })
  claimItem(dir, { id: 't-accept', owner: 'builder' })
  gateItem(dir, { id: 't-accept', evidence: ['README diff checked'] })

  const early = decideItem(dir, { id: 't-accept', decision: 'accept' })
  assert.equal(early.error, undefined)
  assert.equal(early.item.status, 'done')
  assert.equal(early.item.by, undefined)

  const again = decideItem(dir, { id: 't-accept', decision: 'accept' })
  assert.match(again.error, /only an item in in_review/)

  upsertItem(dir, { id: 't-send', title: 'Returned', owner: 'builder' })
  claimItem(dir, { id: 't-send', owner: 'builder' })
  gateItem(dir, { id: 't-send', evidence: ['numbers reproduced'] })
  const back = decideItem(dir, { id: 't-send', decision: 'return', reason: '缺少对照基线' })
  assert.equal(back.item.status, 'in_progress')
  assert.equal(back.item.next, '缺少对照基线')
  assert.deepEqual(back.item.history.at(-1).to, 'in_progress')
})


test('an internal step keeps the gated item it serves as parent', (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-worklog-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  upsertItem(root, { id: 't-alpha', title: 'Alpha gate', kind: 'gated', status: 'in_progress' })
  upsertItem(root, { id: 'alpha-step-1', title: 'Read the paper', kind: 'internal', parent: 't-alpha', status: 'in_progress' })
  const item = readItem(root, 'alpha-step-1')
  assert.equal(item.parent, 't-alpha')
  const created = item.created
  assert.equal(typeof created, 'string')
  assert.ok(created.length > 0)
  upsertItem(root, { id: 'alpha-step-1', status: 'blocked', blocked: 'waiting for the PDF' })
  assert.equal(readItem(root, 'alpha-step-1').created, created)
  const listed = listItems(root).find((entry) => entry.id === 'alpha-step-1')
  assert.equal(listed.parent, 't-alpha')
})

test('an internal step needs an existing gated parent', (t) => {
  const dir = project(t)
  assert.match(upsertItem(dir, { id: 's-bad-kind', title: 'Bad kind', kind: 'step' }).error, /kind must be one of/)
  assert.match(upsertItem(dir, { id: 's-orphan', title: 'Orphan step' }).error, /needs a gated parent/)
  assert.match(
    upsertItem(dir, { id: 's-missing', title: 'Missing parent', parent: 't-missing' }).error,
    /no work item "t-missing"/
  )
  upsertItem(dir, { id: 't-parent', title: 'Parent gate', kind: 'gated' })
  const first = upsertItem(dir, { id: 's-one', title: 'First step', parent: 't-parent' })
  assert.equal(first.error, undefined)
  assert.equal(first.item.parent, 't-parent')
  assert.match(
    upsertItem(dir, { id: 's-two', title: 'Second step', parent: 's-one' }).error,
    /"s-one" is internal/
  )
})

test('a gated item cannot take a parent and no item can be its own parent', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-top', title: 'Top gate', kind: 'gated' })
  assert.match(
    upsertItem(dir, { id: 't-child', title: 'Gated child', kind: 'gated', parent: 't-top' }).error,
    /is gated and cannot have a parent/
  )
  assert.match(
    upsertItem(dir, { id: 's-self', title: 'Self parent', parent: 's-self' }).error,
    /cannot be its own parent/
  )
})

test('legacy two-level parents are refused and a gated item with steps stays gated', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 't-top', title: 'Top gate', kind: 'gated' })
  const items = path.join(dir, '.research', 'worklog', 'items')
  fs.mkdirSync(items, { recursive: true })
  fs.writeFileSync(
    path.join(items, 't-two-level.json'),
    JSON.stringify({ id: 't-two-level', title: 'Legacy nested gate', kind: 'gated', parent: 't-top', status: 'todo' }),
    'utf8'
  )
  assert.match(
    upsertItem(dir, { id: 's-legacy-child', title: 'Child', parent: 't-two-level' }).error,
    /is itself a step/
  )

  upsertItem(dir, { id: 't-holder', title: 'Holder gate', kind: 'gated' })
  upsertItem(dir, { id: 't-other', title: 'Other gate', kind: 'gated' })
  upsertItem(dir, { id: 's-held', title: 'Held step', parent: 't-holder' })
  assert.match(
    upsertItem(dir, { id: 't-holder', kind: 'internal', parent: 't-other' }).error,
    /has 1 step/
  )
})

test('an item keeps its deliverables and drops empty entries', (t) => {
  const dir = project(t)
  upsertItem(dir, {
    id: 't-files',
    title: 'Report',
    owner: 'writer',
    deliverables: [
      { label: 'E2 report', path: 'reports/e2.md' },
      { label: '', path: '' },
      { label: 'Upstream', url: 'https://example.org/paper' }
    ]
  })
  const item = listItems(dir).find((entry) => entry.id === 't-files')
  assert.equal(item.deliverables.length, 2)
  assert.equal(item.deliverables[0].label, 'E2 report')
  assert.equal(item.deliverables[0].path, 'reports/e2.md')
  assert.equal(item.deliverables[1].url, 'https://example.org/paper')
})

test('an item keeps its architecture card links', (t) => {
  const dir = project(t)
  upsertItem(dir, {
    id: 't-links',
    title: 'Linked item',
    architectures: [' method ', 'Method2', 'bad/id', 'method']
  })
  const item = listItems(dir).find((entry) => entry.id === 't-links')
  assert.deepEqual(item.architectures, ['method', 'method2'])
  assert.equal(fs.existsSync(path.join(dir, 'worklog', 't-links.md')), false)
})

test('advisor mode sends new blockers to the advisor and leaves old ones alone', (t) => {
  const dir = project(t)
  assert.deepEqual(readWorklogSettings(dir), { blockedMode: 'human' })
  assert.equal(upsertItem(dir, { id: 'a-1', title: 'First', status: 'blocked', blocked: 'waiting', kind: 'gated' }).item.status, 'blocked')
  assert.deepEqual(writeWorklogSettings(dir, { blockedMode: 'advisor' }), { blockedMode: 'advisor' })
  assert.deepEqual(readWorklogSettings(dir), { blockedMode: 'advisor' })
  const refused = upsertItem(dir, { id: 'b-2', title: 'Second', status: 'blocked', blocked: 'waiting', kind: 'gated' })
  assert.match(refused.error, /blocked decisions go to the advisor/)
  const kept = upsertItem(dir, { id: 'a-1', title: 'First (edited)' })
  assert.equal(kept.item.title, 'First (edited)')
  assert.equal(kept.item.status, 'blocked')
  writeWorklogSettings(dir, { blockedMode: 'human' })
  assert.equal(upsertItem(dir, { id: 'b-2', title: 'Second', status: 'blocked', blocked: 'waiting', kind: 'gated' }).item.status, 'blocked')
})

test('recent activity merges progress, decisions, evidence and status history newest first', (t) => {
  const dir = project(t)
  upsertItem(dir, { id: 'a-1', title: 'First', owner: 'designer', kind: 'gated' })
  claimItem(dir, { id: 'a-1', owner: 'designer' })
  appendProgress(dir, { note: 'checked the baseline', item: 'a-1', by: 'designer' })
  appendDecision(dir, { decision: 'choose the smaller batch', reason: 'lower cost', by: 'lead' })
  appendEvidence(dir, { claim: 'the baseline reproduces', source: 'runs/a-1/summary.md', by: 'reviewer' })

  const rows = listActivity(dir, 20)
  assert.deepEqual(new Set(rows.map((row) => row.type)), new Set(['progress', 'decision', 'evidence', 'status']))
  for (let index = 1; index < rows.length; index += 1) {
    assert.ok(String(rows[index - 1].at) >= String(rows[index].at), 'activity is not newest first')
  }
  const progress = rows.find((row) => row.type === 'progress')
  assert.equal(progress.ref, 'a-1')
  assert.equal(progress.by, 'designer')
  assert.equal(progress.summary, 'checked the baseline')
  const decision = rows.find((row) => row.type === 'decision')
  assert.match(decision.summary, /choose the smaller batch — lower cost/)
  const evidence = rows.find((row) => row.type === 'evidence')
  assert.equal(evidence.ref, 'runs/a-1/summary.md')
  const status = rows.find((row) => row.type === 'status')
  assert.equal(status.ref, 'a-1')
  assert.match(status.summary, /new -> in_progress|todo -> in_progress/)
  assert.equal(listActivity(dir, 2).length, 2)
})
