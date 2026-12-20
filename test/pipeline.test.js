import assert from 'node:assert/strict'
import test from 'node:test'
import { pipelineFields, summarizePipeline } from '../plugin/pipeline.js'

const at = ms => new Date(ms).toISOString()
const queued = { state: 'approved', prepared: true, resource: 'gpu', createdAt: at(5) }

test('manifest projection exposes only pipeline fields and fails closed on inconsistent readiness', () => {
  const fields = {
    resource: 'gpu', priority: 3, dependsOn: ['first'], prepared: true,
    owner: 'runner', eta: 'soon', blocker: '', candidate: 'c', stage: 'fit', modelKind: 'single',
    stopWarning: 'warning', budgetSource: 'user', budgetEvidence: 'user request', hardLimitSeconds: 60,
    codeReady: true, configReady: true, launcherReady: true, reviewReady: true
  }
  assert.deepEqual(pipelineFields({ ...fields, evidence: 'log', state: 'failed', name: 'x' }), fields)
  for (const bad of [{ blocker: 'wait' }, { blocker: {} }, { codeReady: false }, { configReady: 1 },
    { launcherReady: undefined }, { reviewReady: 'true' }, { prepared: 'false' }, { resource: {} },
    { dependsOn: 'first' }, { dependsOn: [''] }, { priority: '3' }, { stage: 'unknown' },
    { budgetEvidence: [] }, { hardLimitSeconds: -1 }, { budgetSource: 'estimate' }]) {
    assert.equal(pipelineFields({ ...fields, ...bad }).prepared, false, JSON.stringify(bad))
  }
  const legacy = pipelineFields({ resource: [], dependsOn: {}, candidate: 1, budgetSource: 'other' })
  assert.equal(legacy.prepared, false)
  assert.deepEqual(legacy.dependsOn, [])
  assert.equal(legacy.resource, '')
  assert.equal(legacy.budgetSource, 'estimate')
})

test('legacy metadata cannot crash the queue or silently clear dependencies', () => {
  const { resources, trained } = summarizePipeline([
    { ...queued, name: 'legacy', resource: { gpu: 0 } },
    { ...queued, name: 'bad', dependsOn: 'missing', blocker: {}, owner: [], eta: {} },
    { ...queued, name: 'valid' },
    { name: 'fit', state: 'completed', modelKind: 'single', stage: 'fit', candidate: 'x', evidence: [] }
  ].map(run => ({ ...run, ...pipelineFields({ codeReady: true, configReady: true, launcherReady: true, reviewReady: true, ...run }) })))
  assert.equal(resources.length, 1)
  assert.equal(resources[0].dispatch, 'valid')
  assert.deepEqual(resources[0].blocked, [{ name: 'bad', reason: 'not prepared', owner: '', eta: '' }])
  assert.equal(trained, 0)
})

test('an explicit resource has a queue even before any run is assigned to it', () => {
  assert.deepEqual(summarizePipeline([]), { resources: [], trained: 0, scored: 0 })
  const result = summarizePipeline([{ ...queued, resource: ' ', name: 'legacy' }], { resource: 'gpu' })
  assert.deepEqual(result.resources, [{ resource: 'gpu', running: 0, approved: 0, ready: 0,
    target: 2, gap: 2, next: '', dispatch: '', busyMs: 0, idleMs: null, blocked: [] }])
})

test('a busy resource keeps its ready queue, without preventing another dispatch', () => {
  const runs = Object.freeze([
    { resource: 'gpu', state: 'running', name: 'active', startedAt: at(70) },
    { ...queued, name: 'later', priority: 2, createdAt: at(6) },
    { ...queued, name: 'low', priority: 1, createdAt: at(1) },
    { ...queued, name: 'b', priority: 2 }, { ...queued, name: 'a', priority: 2 },
    { ...queued, name: 'other', resource: 'cpu', dependsOn: ['done'] },
    { resource: 'gpu', state: 'completed', name: 'done', startedAt: at(50), finishedAt: at(80) }
  ])
  const { resources } = summarizePipeline(runs, { queueDepth: 3 }, 100)
  assert.deepEqual(resources.find(r => r.resource === 'gpu'), {
    resource: 'gpu', running: 1, approved: 4, ready: 4, target: 3, gap: 0,
    next: 'a', dispatch: '', busyMs: 50, idleMs: 0, blocked: []
  })
  const cpu = resources.find(r => r.resource === 'cpu')
  assert.equal(cpu.dispatch, 'other')
  assert.equal(cpu.gap, 2)
})

test('approval, preparation, blockers and every dependency gate readiness', () => {
  const [gpu] = summarizePipeline([
    { ...queued, name: 'pending', state: 'awaiting_approval' },
    { ...queued, name: 'invalid', prepared: 'false' },
    { ...queued, name: 'blocked', blocker: 'quota', owner: 'runner', eta: 'tomorrow' },
    { ...queued, name: 'missing', dependsOn: ['ok', 'absent'] },
    { ...queued, name: 'retry', dependsOn: ['failed'] },
    { name: 'ok', state: 'completed' }, { name: 'failed', state: 'failed' }
  ]).resources
  assert.equal(gpu.approved, 4)
  assert.equal(gpu.ready, 0)
  assert.equal(gpu.dispatch, '')
  assert.equal(gpu.blocked.length, 4)
  assert.deepEqual(gpu.blocked.find(r => r.name === 'blocked'),
    { name: 'blocked', reason: 'quota', owner: 'runner', eta: 'tomorrow' })
  assert.match(gpu.blocked.find(r => r.name === 'missing').reason, /absent/)
})

test('busy time merges overlapping history and ignores unlaunched or invalid intervals', () => {
  const history = [[20, 60], [10, 40], [30, 35], [65, 70], [90, 75]].map(([start, end]) =>
    ({ resource: 'gpu', state: 'failed', startedAt: at(start), finishedAt: at(end) }))
  history.push({ resource: 'gpu', state: 'stopped', finishedAt: at(95) })
  const [gpu] = summarizePipeline(history, {}, 100).resources
  assert.equal(gpu.busyMs, 55)
  assert.equal(gpu.idleMs, 30)
  const [unknown] = summarizePipeline([{ resource: 'gpu', state: 'running' }, { ...queued, name: 'wait' }]).resources
  assert.equal(unknown.busyMs, 0)
  assert.equal(unknown.dispatch, '')
})

test('only evidenced completed single models count, once per candidate per stage', () => {
  const fit = { state: 'completed', modelKind: 'single', candidate: 'x', stage: 'fit', evidence: 'log' }
  const { trained, scored } = summarizePipeline([
    fit, fit, { ...fit, stage: 'score' }, { ...fit, stage: 'score', candidate: 'y' },
    { ...fit, candidate: 'z', evidence: ' ' }, { ...fit, candidate: ' ' },
    { ...fit, candidate: 'z', modelKind: 'ensemble' }, { ...fit, candidate: 'z', modelKind: 'control' },
    { ...fit, candidate: 'z', stage: 'pretrain' }, { ...fit, candidate: 'z', state: 'failed' }
  ])
  assert.deepEqual([trained, scored], [1, 2])
})
