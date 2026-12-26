import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import {
  ARCH_NODE_TEXT,
  architectureBoxes,
  architectureNodeBox,
  arrangeArchitectureCard,
  buildPanelState,
  cancelRun,
  checkArchitectureCard,
  finishRun,
  registerRun,
  startRun,
  listArchitectureCards,
  layoutArchitectureCard,
  normalizeArchitectureCard,
  panelState,
  readArchitectureCard,
  readExperimentSettings,
  sanitizeCardId,
  saveArchitectureCard,
  setArchitectureArchived,
  setRunApproval,
  sessionFileResourceAddress,
  teamRoster,
  writeExperimentSettings
} from '../plugin/index.js'
import { upsertItem, writePlan } from '../plugin/worklog.js'

function makeRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-arch-'))
  writePlan(root, {
    objective: 'Prove the lattice representation transfers across datasets',
    milestone: 'E2 reproduction',
    next: 'align the fourth seed'
  })
  return root
}

test('sanitizeCardId accepts simple ids and rejects paths', () => {
  assert.equal(sanitizeCardId('mec-lattice'), 'mec-lattice')
  assert.equal(sanitizeCardId(' MEC_Lattice '), 'mec_lattice')
  assert.equal(sanitizeCardId('../escape'), undefined)
  assert.equal(sanitizeCardId(''), undefined)
})

test('normalizeArchitectureCard clamps geometry and drops dangling edges', () => {
  const card = normalizeArchitectureCard({
    id: 'method',
    title: 'Method',
    description: '方法总览',
    canvas: { width: 99999, height: 10 },
    nodes: [
      { id: 'input', label: 'vitals', x: -50, y: 10, w: 1, h: 9999 },
      { id: 'encoder', label: 'lattice encoder', x: 200, y: 40 }
    ],
    edges: [
      { from: 'input', to: 'encoder' },
      { from: 'input', to: 'missing' }
    ]
  })

  assert.equal(card.id, 'method')
  assert.equal(card.version, 1)
  assert.equal(card.description, '方法总览')
  assert.equal(card.canvas.width, 4000)
  assert.equal(card.canvas.height, 200)
  assert.equal(card.nodes[0].x, 0)
  assert.equal(card.nodes[0].w, 60)
  assert.equal(card.nodes[0].h, 240)
  assert.equal(card.edges.length, 1)
})

test('normalizeArchitectureCard rejects an empty or malformed card', () => {
  assert.match(normalizeArchitectureCard({ id: 'x', nodes: [] }).error, /at least one node/)
  assert.match(normalizeArchitectureCard({ id: 'bad id', nodes: [] }).error, /id must match/)
  assert.match(normalizeArchitectureCard({
    id: 'x',
    nodes: [{ id: 'a' }, { id: 'a' }]
  }).error, /duplicate node id/)
})

test('saveArchitectureCard versions, rejects a stale write and round-trips', () => {
  const root = makeRoot()
  const first = saveArchitectureCard(root, {
    id: 'method',
    title: 'Method',
    nodes: [{ id: 'input', label: 'vitals', x: 40, y: 40 }, { id: 'encoder', label: 'encoder', x: 240, y: 40 }],
    edges: [{ from: 'input', to: 'encoder' }]
  })

  assert.equal(first.version, 1)
  const stored = readArchitectureCard(root, 'method')
  assert.equal(stored.id, 'method')
  assert.equal(stored.nodes.length, 2)
  assert.equal(listArchitectureCards(root).length, 1)

  const second = saveArchitectureCard(root, {
    ...stored,
    notes: [{ text: 'does this layer keep the mask?', targets: ['encoder'] }]
  }, 1)
  assert.equal(second.version, 2)
  assert.equal(second.notes.length, 1)

  const stale = saveArchitectureCard(root, { ...stored, nodes: stored.nodes }, 1)
  assert.match(stale.error, /version conflict/)
  assert.equal(readArchitectureCard(root, 'method').version, 2)
})

test('setArchitectureArchived retires a card, keeps it readable and restores it', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-archive-'))
  const saved = saveArchitectureCard(root, {
    id: 'pipeline',
    title: 'Pipeline',
    nodes: [{ id: 'n1', label: 'input', x: 20, y: 40 }]
  })
  assert.equal(saved.archived, false)

  const retired = setArchitectureArchived(root, saved.id, true)
  assert.equal(retired.archived, true)
  assert.equal(readArchitectureCard(root, saved.id).archived, true)
  assert.equal(listArchitectureCards(root)[0].archived, true)

  // saving the card again must not drop the archive flag
  const touched = saveArchitectureCard(root, { ...readArchitectureCard(root, saved.id), description: 'kept' })
  assert.equal(touched.archived, true)

  const restored = setArchitectureArchived(root, saved.id, false)
  assert.equal(restored.archived, false)
  assert.equal(readArchitectureCard(root, saved.id).archived, false)

  assert.match(setArchitectureArchived(root, 'missing', true).error, /No architecture card/)
  assert.match(setArchitectureArchived(root, '../escape', true).error, /id must match/)
})

test('buildPanelState reads the worklog, design docs and architecture cards', () => {
  const root = makeRoot()
  fs.mkdirSync(path.join(root, 'docs', 'design'), { recursive: true })
  fs.writeFileSync(path.join(root, 'docs', 'design', 'e2.md'), [
    '# E2',
    '',
    '## Question',
    '',
    'Does the lattice representation transfer to the second cohort?'
  ].join('\n'))
  saveArchitectureCard(root, {
    id: 'method',
    title: 'Method',
    nodes: [{ id: 'input', label: 'vitals' }]
  })
  upsertItem(root, { id: 'e2', title: 'E2 reproduction', owner: 'runner', status: 'in_progress', kind: 'gated', next: 'fourth seed' })

  const state = buildPanelState(root)
  assert.equal(state.worklog.objective, 'Prove the lattice representation transfers across datasets')
  assert.equal(state.worklog.milestone, 'E2 reproduction')
  assert.equal(state.cards.length, 1)
  assert.equal(state.cards[0].id, 'e2')
  assert.equal(state.cards[0].status, 'in_progress')
  assert.equal(state.designs.length, 1)
  assert.match(state.designs[0].question, /transfer/)
  assert.equal(state.architectures.length, 1)
  assert.equal(state.architectures[0].id, 'method')
})

test('buildPanelState reads experiment approval, elapsed time and newest-first order', () => {
  const root = makeRoot()
  const runs = path.join(root, 'runs')
  for (const name of ['exp-old', 'exp-new']) {
    fs.mkdirSync(path.join(runs, name), { recursive: true })
  }
  fs.writeFileSync(path.join(runs, 'exp-old', 'manifest.json'), JSON.stringify({
    status: 'done',
    seeds: '4/4',
    startedAt: '2026-11-09T00:00:00.000Z',
    finishedAt: '2026-11-09T02:00:00.000Z',
    approval: { state: 'approved' }
  }))
  fs.writeFileSync(path.join(runs, 'exp-new', 'manifest.json'), JSON.stringify({
    status: 'running',
    seeds: '1/4',
    startedAt: new Date(Date.now() - 65 * 60 * 1000).toISOString()
  }))

  const state = buildPanelState(root)
  assert.equal(state.experimentSettings.approval, 'required')
  assert.equal(state.runs.length, 2)
  assert.equal(state.runs[0].name, 'exp-new')
  assert.equal(state.runs[0].running, true)
  assert.equal(state.runs[0].approval, 'pending')
  assert.ok(state.runs[0].elapsedMs >= 64 * 60 * 1000)
  assert.equal(state.runs[1].name, 'exp-old')
  assert.equal(state.runs[1].approval, 'approved')
  assert.equal(state.runs[1].elapsedMs, 2 * 60 * 60 * 1000)
})

test('buildPanelState only lists directories that carry a run manifest', () => {
  const root = makeRoot()
  const runs = path.join(root, 'runs')
  fs.mkdirSync(runs, { recursive: true })
  fs.writeFileSync(path.join(runs, '.gitignore'), '*.log\n')
  fs.mkdirSync(path.join(runs, 'blocked'), { recursive: true })
  fs.mkdirSync(path.join(runs, 'reviewer', 'notes'), { recursive: true })
  fs.writeFileSync(path.join(runs, 'notes.txt'), 'scratch\n')
  fs.mkdirSync(path.join(runs, 'exp-ok'), { recursive: true })
  fs.writeFileSync(path.join(runs, 'exp-ok', 'manifest.json'), JSON.stringify({ status: 'planned' }))

  const state = buildPanelState(root)
  assert.equal(state.runs.length, 1)
  assert.equal(state.runs[0].name, 'exp-ok')
})

test('unfinished and approved-not-started runs survive a long finished history', () => {
  const root = makeRoot()
  const runs = path.join(root, 'runs')
  const writeRun = (name, manifest) => {
    fs.mkdirSync(path.join(runs, name), { recursive: true })
    fs.writeFileSync(path.join(runs, name, 'manifest.json'), JSON.stringify(manifest))
  }
  // 385 finished runs, like a long project history, plus 12 unfinished runs:
  // 8 approved and never started, 2 awaiting approval, 1 planned, 1 running.
  for (let index = 0; index < 385; index += 1) {
    const at = new Date(Date.parse('2026-10-01T00:00:00.000Z') + index * 60 * 1000).toISOString()
    writeRun(`hist-${String(index).padStart(3, '0')}`, {
      state: 'completed',
      startedAt: at,
      finishedAt: new Date(Date.parse(at) + 30 * 1000).toISOString()
    })
  }
  for (let index = 1; index <= 8; index += 1) {
    writeRun(`queue-${index}`, {
      state: 'approved',
      status: 'approved',
      createdAt: new Date(Date.parse('2026-12-20T06:00:00.000Z') + index * 1000).toISOString(),
      approval: { state: 'approved', by: 'user' }
    })
  }
  writeRun('await-2', {
    state: 'awaiting_approval',
    status: 'awaiting_approval',
    createdAt: '2026-12-20T06:00:20.000Z',
    approval: { state: 'pending' }
  })
  writeRun('await-1', {
    state: 'awaiting_approval',
    status: 'awaiting_approval',
    createdAt: '2026-12-20T06:00:15.000Z',
    approval: { state: 'pending' }
  })
  writeRun('plan-1', {
    state: 'planned',
    status: 'planned',
    createdAt: '2026-12-20T06:00:30.000Z'
  })
  writeRun('gpu-running', {
    state: 'running',
    status: 'running',
    createdAt: '2026-12-20T05:50:00.000Z',
    startedAt: '2026-12-20T05:56:22.605Z'
  })

  const state = buildPanelState(root)
  assert.equal(state.runsTotal, 397)
  assert.equal(state.openRunsTotal, 12)
  assert.equal(state.finishedRunsTotal, 385)
  assert.equal(state.finishedRunsShown, 385)
  assert.equal(state.runs.length, 397, 'all unfinished and finished runs')
  assert.equal(state.runs[0].name, 'gpu-running')
  assert.deepEqual(
    state.runs.slice(1, 9).map((run) => run.name),
    ['queue-1', 'queue-2', 'queue-3', 'queue-4', 'queue-5', 'queue-6', 'queue-7', 'queue-8'],
    'approved-not-started runs stay visible, oldest registration first'
  )
  assert.equal(new Set(state.runs.map(run => run.name)).size, 397)
  assert.equal(state.runs[12].name, 'hist-384', 'finished history stays newest first')
  assert.equal(state.runs.at(-1).name, 'hist-000')
  const queued = state.runs.find((run) => run.name === 'queue-8')
  assert.equal(queued.state, 'approved')
  assert.equal(queued.startedAt, '', 'an approved run is not stamped as started')
  assert.equal(state.runs.find((run) => run.name === 'queue-1').createdAt, '2026-12-20T06:00:01.000Z')
})

test('Lead model follows the current session selection and never inherits stale effort', async () => {
  const lead = { id: 'switch-lead', options: { model: 'initial', reasoningEffort: 'high' } }
  const ctx = { agents: { get: () => lead }, subagents: { rootOf: () => lead, listDescendants: async () => [] } }
  const read = async () => {
    const [row] = await teamRoster(ctx, lead.id, [])
    return [row.model, row.effort]
  }
  assert.deepEqual(await read(), ['initial', 'high'])
  lead.model = { current: () => ({ provider: 'provider', model: 'selected', reasoningEffort: 'low' }) }
  assert.deepEqual(await read(), ['selected', 'low'])
  lead.model.current = () => ({ provider: 'provider', model: 'auto' })
  assert.deepEqual(await read(), ['auto', ''])
  lead.model.current = () => { throw new Error('unavailable') }
  assert.deepEqual(await read(), ['initial', 'high'])
})

test('experiment settings and run approval persist to disk', () => {
  const root = makeRoot()
  fs.mkdirSync(path.join(root, 'runs', 'exp-1'), { recursive: true })
  fs.writeFileSync(path.join(root, 'runs', 'exp-1', 'manifest.json'), JSON.stringify({ status: 'planned' }))

  assert.equal(readExperimentSettings(root).approval, 'required')
  writeExperimentSettings(root, { approval: 'auto' })
  assert.equal(readExperimentSettings(root).approval, 'auto')
  assert.equal(buildPanelState(root).runs[0].approval, 'auto')

  setRunApproval(root, 'exp-1', 'approved')
  const stored = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-1', 'manifest.json'), 'utf8'))
  assert.equal(stored.approval.state, 'approved')
  assert.equal(stored.approval.by, 'user')
  assert.match(setRunApproval(root, '../escape', 'approved').error, /invalid run id/)
  assert.match(setRunApproval(root, 'missing', 'approved').error, /no manifest/)
})

test('teamRoster reports the Lead and continuable children with their work item', async () => {
  const ctx = {
    agents: {
      get: (id) => (id === 's-1'
        ? { id: 's-1', status: 'running', options: { model: 'deepseek/deepseek-v4.1-flash', reasoningEffort: 'high' } }
        : id === 's-builder'
          ? { id: 's-builder', status: 'inactive' }
          : undefined)
    },
    subagents: {
      rootOf: () => ({ id: 's-1' }),
      listDescendants: async () => ([
        { id: 's-builder', path: 'builder', label: 'implementation', mode: 'continuable' },
        { id: 's-legacy-0', mode: 'continuable' },
        { id: 's-custom', path: 'elha-r-advisor', label: 'custom teammate', mode: 'continuable' },
        { id: 's-scout', path: 'data-scout', label: 'temporary data scout', mode: 'continuable' },
        { id: 's-unrecorded', path: 'data', label: 'unrecorded data child', mode: 'continuable' },
        { id: 's-nested', path: 'builder/checker', label: 'nested probe', mode: 'continuable' },
        { id: 's-mnemom', path: 'mnemom-run-v1-1150abcdef', label: 'mnemom run', mode: 'continuable' },
        { id: 's-broken', kind: 'diagnostic', reason: 'corrupt', mode: 'continuable' },
        { id: 's-oneshot', mode: 'one-shot', label: 'probe' }
      ])
    },
    sessionQuery: {
      observeSession: async () => ({
        events: [
          { type: 'team/member', data: { version: 2, member: { id: 's-legacy-0', name: 'data', description: 'Dataset audit', provider: 'spawn', context: 'fresh', phase: 'active' } } },
          { type: 'team/member', data: { version: 2, member: { id: 's-legacy-1', name: 'researcher', description: 'Literature search', provider: 'spawn', context: 'fresh', phase: 'active' } } }
        ]
      })
    }
  }
  const items = [
    { id: 'task-3', title: '编码器脚手架', owner: 'builder', status: 'in_progress' },
    { id: 'task-4', title: '基准生成器', owner: 'designer', status: 'todo' }
  ]
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-roster-'))
  fs.mkdirSync(path.join(root, '.research', 'team'), { recursive: true })
  fs.writeFileSync(
    path.join(root, '.research', 'team', 'members.jsonl'),
    `${JSON.stringify({ id: 's-builder', name: 'builder', role: 'builder' })}\n`
      + `${JSON.stringify({ id: 's-custom', name: 'elha-r-advisor' })}\n`
  )
  const roster = await teamRoster(ctx, 's-1', items, root)
  assert.equal(roster.length, 5)
  assert.equal(roster[0].name, 'lead')
  assert.equal(roster[0].role, 'lead')
  assert.equal(roster[0].status, 'running')
  assert.equal(roster[0].model, 'deepseek/deepseek-v4.1-flash')
  assert.equal(roster[0].effort, 'high')
  assert.deepEqual(roster[1], {
    id: 's-builder',
    name: 'builder',
    role: 'teammate',
    status: 'inactive',
    description: 'implementation',
    model: '',
    effort: '',
    modelSource: 'unknown',
    item: { id: 'task-3', title: '编码器脚手架', status: 'in_progress', updated: undefined, next: undefined }
  })
  assert.equal(roster[2].name, 'data')
  assert.equal(roster[2].legacy, true)
  assert.equal(roster[2].description, 'Dataset audit')
  assert.equal(roster[3].name, 'elha-r-advisor')
  assert.equal(roster[3].legacy, undefined)
  assert.equal(roster[3].description, 'custom teammate')
  assert.equal(roster[4].name, 'researcher')
  assert.equal(roster[4].legacy, true)
  assert.equal(roster[4].description, 'Literature search')
  assert.equal(roster.some((row) => row.name === 'data-scout'), false)
  assert.equal(roster.some((row) => row.name === 'data'), true, 'the recorded legacy data member stays')
  assert.equal(roster.some((row) => row.id === 's-unrecorded'), false)
  assert.equal(roster.some((row) => row.name.includes('mnemom')), false)
  assert.equal(roster.some((row) => row.name.includes('/')), false)
  assert.equal((await teamRoster(ctx, 'missing', items)).length, 0)
  assert.equal((await teamRoster({}, 's-1', items)).length, 0)
})

test('panelState keeps the last good roster through a failed poll', async () => {
  const root = makeRoot()
  const sessionId = `s-panel-fallback-${Date.now()}`
  fs.mkdirSync(path.join(root, '.research', 'team'), { recursive: true })
  fs.writeFileSync(
    path.join(root, '.research', 'team', 'members.jsonl'),
    `${JSON.stringify({ id: 's-fb-child', name: 'builder', role: 'builder' })}\n`
  )
  const goodCtx = {
    agents: { get: () => ({ id: sessionId, status: 'running' }) },
    subagents: {
      rootOf: () => ({ id: sessionId }),
      listDescendants: async () => ([{ id: 's-fb-child', path: 'builder', mode: 'continuable' }])
    },
    sessionQuery: { observeSession: async () => ({ events: [] }) }
  }
  const first = await panelState(goodCtx, root, sessionId)
  assert.deepEqual(first.team.map((row) => row.name), ['lead', 'builder'])

  // The agent is briefly missing from the registry (turn handover): the route
  // must answer with the previous rows instead of an empty team.
  const failed = await panelState({}, root, sessionId)
  assert.deepEqual(failed.team.map((row) => row.name), ['lead', 'builder'])

  // A successful later read is authoritative: an archived teammate leaves the
  // cached rows smaller, so the fallback cannot keep a stale member forever.
  const archived = await panelState({
    ...goodCtx,
    subagents: { ...goodCtx.subagents, listDescendants: async () => [] }
  }, root, sessionId)
  assert.deepEqual(archived.team.map((row) => row.name), ['lead'])
  const failedAgain = await panelState({}, root, sessionId)
  assert.deepEqual(failedAgain.team.map((row) => row.name), ['lead'])
})

test('teamRoster reads the project members file and the legacy log once', async () => {
  let observations = 0
  const ctx = {
    agents: {
      get: (id) => (id === 's-cached-team' ? { id: 's-cached-team', status: 'running' } : undefined)
    },
    subagents: {
      rootOf: () => ({ id: 's-cached-team' }),
      listDescendants: async () => ([
        { id: 's-tracked', path: 'custom-agent', label: 'custom teammate', mode: 'continuable' },
        { id: 's-legacy-old', mode: 'continuable' }
      ])
    },
    sessionQuery: {
      observeSession: async () => {
        observations += 1
        return {
          events: [
            { type: 'team/member', data: { member: { id: 's-legacy-old', name: 'legacy-name', description: 'old teammate', phase: 'active' } } }
          ]
        }
      }
    }
  }
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-roster-cache-'))
  fs.mkdirSync(path.join(root, '.research', 'team'), { recursive: true })
  fs.writeFileSync(
    path.join(root, '.research', 'team', 'members.jsonl'),
    `${JSON.stringify({ id: 's-tracked', name: 'custom-agent', role: 'designer' })}\n`
  )
  const first = await teamRoster(ctx, 's-cached-team', [], root)
  // The tracked id has no standard role in its path, so only members.jsonl
  // (read from `projectRoot`, not the root Agent) admits it to the roster.
  assert.equal(first.some((row) => row.id === 's-tracked'), true)
  assert.equal(observations, 1)
  const second = await teamRoster(ctx, 's-cached-team', [], root)
  assert.deepEqual(second, first)
  assert.equal(observations, 1)
})

test('experiments move through the lifecycle through the tool functions', () => {
  const root = makeRoot()
  const registered = registerRun(root, {
    run: 'exp-1',
    question: 'does the gate improve DICE',
    seeds: '4',
    budget: '2 GPU-hours',
    decisionRule: 'kill below 0.88 at the pilot'
  })
  assert.equal(registered.state, 'awaiting_approval')
  assert.match(registerRun(root, { run: 'exp-1' }).error, /already exists/)
  assert.match(startRun(root, { run: 'exp-1' }).error, /needs the user's approval/)

  setRunApproval(root, 'exp-1', 'approved')
  assert.equal(buildPanelState(root).runs[0].state, 'approved')

  assert.equal(startRun(root, { run: 'exp-1' }).state, 'running')
  const running = buildPanelState(root).runs[0]
  assert.equal(running.running, true)
  assert.equal(running.state, 'running')

  assert.equal(finishRun(root, { run: 'exp-1', state: 'stopped', reason: 'kill criterion hit' }).state, 'stopped')
  const stopped = buildPanelState(root).runs[0]
  assert.equal(stopped.state, 'stopped')
  assert.equal(stopped.running, false)
  assert.equal(stopped.reason, 'kill criterion hit')
  assert.match(startRun(root, { run: 'exp-1' }).error, /already stopped/)
  assert.match(finishRun(root, { run: 'missing', state: 'completed' }).error, /no manifest/)
  assert.match(finishRun(root, { run: 'exp-1', state: 'nonsense' }).error, /must be completed, stopped or failed/)
})

test('an approved run that never started can be withdrawn from the queue and kept in history', () => {
  const root = makeRoot()
  registerRun(root, { run: 'exp-withdraw', resource: 'gpu:0', decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'exp-withdraw', 'approved')
  let panel = buildPanelState(root)
  assert.equal(panel.openRunsTotal, 1)
  assert.equal(panel.pipeline.resources[0].approved, 1)
  const withdrawn = cancelRun(root, { run: 'exp-withdraw', reason: 'superseded by the revised protocol' })
  assert.equal(withdrawn.state, 'canceled')
  assert.equal(withdrawn.approval, 'revoked')
  assert.match(withdrawn.canceledAt, /^\d{4}-\d{2}-\d{2}T/)
  panel = buildPanelState(root)
  assert.equal(panel.openRunsTotal, 0)
  assert.equal(panel.finishedRunsTotal, 1)
  const row = panel.runs.find((entry) => entry.name === 'exp-withdraw')
  assert.equal(row.state, 'canceled')
  assert.equal(row.startedAt, '', 'canceling a run never invents a start time')
  assert.equal(row.elapsedMs, 0)
  assert.equal(row.reason, 'superseded by the revised protocol')
  assert.equal(row.canceledAt, withdrawn.canceledAt)
  assert.equal(panel.pipeline.resources[0].approved, 0)
  assert.equal(panel.pipeline.resources[0].ready, 0)
  const stored = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-withdraw', 'manifest.json'), 'utf8'))
  assert.equal(stored.approval.state, 'revoked')
  assert.equal(stored.approval.previousState, 'approved')
  assert.match(startRun(root, { run: 'exp-withdraw' }).error, /already canceled/)
  assert.match(cancelRun(root, { run: 'exp-withdraw' }).error, /already canceled/)
  assert.match(finishRun(root, { run: 'exp-withdraw', state: 'stopped' }).error, /already canceled/)
  assert.match(setRunApproval(root, 'exp-withdraw', 'approved').error, /already canceled/)
})

test('cancelRun closes only unstarted runs; started work must record its real outcome', () => {
  const root = makeRoot()
  registerRun(root, { run: 'exp-pending', decisionRule: 'stop below 0.8' })
  assert.equal(cancelRun(root, { run: 'exp-pending' }).state, 'canceled')
  const plannedDir = path.join(root, 'runs', 'exp-planned')
  fs.mkdirSync(plannedDir, { recursive: true })
  fs.writeFileSync(path.join(plannedDir, 'manifest.json'), JSON.stringify({ state: 'planned', createdAt: new Date().toISOString() }))
  assert.equal(cancelRun(root, { run: 'exp-planned' }).state, 'canceled')
  registerRun(root, { run: 'exp-live', decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'exp-live', 'approved')
  assert.equal(startRun(root, { run: 'exp-live' }).state, 'running')
  assert.match(cancelRun(root, { run: 'exp-live' }).error, /is running/)
  assert.equal(buildPanelState(root).openRunsTotal, 1)
  assert.equal(finishRun(root, { run: 'exp-live', state: 'stopped', reason: 'stopped by the user' }).state, 'stopped')
  assert.match(buildPanelState(root).runs.find((entry) => entry.name === 'exp-live').reason, /stopped by the user/)
  registerRun(root, { run: 'exp-done', decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'exp-done', 'approved')
  startRun(root, { run: 'exp-done' })
  assert.equal(finishRun(root, { run: 'exp-done', state: 'completed' }).state, 'completed')
  assert.match(cancelRun(root, { run: 'exp-done' }).error, /already completed/)
  const withStart = path.join(root, 'runs', 'exp-started-approved')
  fs.mkdirSync(withStart, { recursive: true })
  fs.writeFileSync(path.join(withStart, 'manifest.json'), JSON.stringify({
    state: 'approved',
    startedAt: '2026-12-20T01:00:00.000Z',
    approval: { state: 'approved' }
  }))
  assert.match(cancelRun(root, { run: 'exp-started-approved' }).error, /recorded start/)
  assert.match(cancelRun(root, { run: 'missing' }).error, /has no manifest/)
  assert.match(cancelRun(root, { run: '../escape' }).error, /run id must match/)
})

test('canceling pinned experiments releases the pending architecture reference', () => {
  const root = makeRoot()
  saveArchitectureCard(root, {
    id: 'method',
    title: 'Method',
    nodes: [{ id: 'a', label: 'Input' }],
    edges: []
  })
  upsertItem(root, { id: 'study', title: 'Study', kind: 'gated', architectures: ['method'] })
  registerRun(root, { run: 'queued', architectures: ['method'], decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'queued', 'approved')
  registerRun(root, { run: 'queued-2', architectures: ['method'], decisionRule: 'stop below 0.8' })
  upsertItem(root, { id: 'study', architectures: [] })
  assert.equal(readArchitectureCard(root, 'method').archived, false)
  cancelRun(root, { run: 'queued', reason: 'obsolete' })
  assert.equal(readArchitectureCard(root, 'method').archived, false, 'the second queued run still holds the card')
  cancelRun(root, { run: 'queued-2', reason: 'obsolete' })
  assert.equal(readArchitectureCard(root, 'method').archived, true)
})

test('experiments record the real times of a launch and an ending the tool did not see', () => {
  const root = makeRoot()
  registerRun(root, { run: 'exp-backfill', decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'exp-backfill', 'approved')
  const started = startRun(root, { run: 'exp-backfill', startedAt: '2026-11-09T00:00:00.000Z' })
  assert.equal(started.state, 'running')
  assert.equal(started.startedAt, '2026-11-09T00:00:00.000Z')
  const stored = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-backfill', 'manifest.json'), 'utf8'))
  assert.equal(stored.startedAtSource, 'reported')

  const finished = finishRun(root, { run: 'exp-backfill', state: 'completed', finishedAt: '2026-11-09T02:00:00.000Z' })
  assert.equal(finished.finishedAt, '2026-11-09T02:00:00.000Z')
  const closed = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-backfill', 'manifest.json'), 'utf8'))
  assert.equal(closed.finishedAtSource, 'reported')
  const row = buildPanelState(root).runs.find((entry) => entry.name === 'exp-backfill')
  assert.equal(row.startedAt, '2026-11-09T00:00:00.000Z')
  assert.equal(row.elapsedMs, 2 * 60 * 60 * 1000)
})

test('a run whose launch was never recorded closes without a fabricated start', () => {
  const root = makeRoot()
  registerRun(root, { run: 'exp-crash', decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'exp-crash', 'approved')
  const closed = finishRun(root, { run: 'exp-crash', state: 'failed', reason: 'launcher aborted at 50 steps' })
  assert.equal(closed.state, 'failed')
  const stored = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-crash', 'manifest.json'), 'utf8'))
  assert.equal(stored.startedAt, undefined)
  assert.equal(stored.finishedAtSource, 'tool')
  const row = buildPanelState(root).runs.find((entry) => entry.name === 'exp-crash')
  assert.equal(row.startedAt, '')
  assert.equal(row.elapsedMs, 0)
  assert.notEqual(row.finishedAt, '')
})

test('the lifecycle refuses a completed run with no start, a reversed order and a future time', () => {
  const root = makeRoot()
  registerRun(root, { run: 'exp-guard', decisionRule: 'stop below 0.8' })
  setRunApproval(root, 'exp-guard', 'approved')
  assert.match(finishRun(root, { run: 'exp-guard', state: 'completed' }).error, /no recorded start/)
  assert.match(
    finishRun(root, {
      run: 'exp-guard',
      state: 'stopped',
      startedAt: '2026-11-09T02:00:00.000Z',
      finishedAt: '2026-11-09T01:00:00.000Z'
    }).error,
    /before startedAt/
  )
  assert.match(finishRun(root, { run: 'exp-guard', state: 'stopped', finishedAt: '2999-01-01T00:00:00.000Z' }).error, /in the future/)
  assert.match(startRun(root, { run: 'exp-guard', startedAt: '2999-01-01T00:00:00.000Z' }).error, /in the future/)
  assert.equal(finishRun(root, { run: 'exp-guard', state: 'stopped', reason: 'queued, cancelled before launch' }).state, 'stopped')
  assert.match(finishRun(root, { run: 'exp-guard', state: 'stopped' }).error, /already stopped/)
})

test('register and approval keep the legacy status field in step with the lifecycle state', () => {
  const root = makeRoot()
  registerRun(root, { run: 'exp-status', decisionRule: 'stop below 0.8' })
  let stored = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-status', 'manifest.json'), 'utf8'))
  assert.equal(stored.state, 'awaiting_approval')
  assert.equal(stored.status, 'awaiting_approval')
  setRunApproval(root, 'exp-status', 'approved')
  stored = JSON.parse(fs.readFileSync(path.join(root, 'runs', 'exp-status', 'manifest.json'), 'utf8'))
  assert.equal(stored.state, 'approved')
  assert.equal(stored.status, 'approved')
})

test('architecture cards keep the group the project defines', () => {
  const root = makeRoot()
  const saved = saveArchitectureCard(root, {
    id: 'train-flow',
    title: '训练流程',
    description: '从数据到损失的每一步',
    group: '  训练  ',
    nodes: [{ id: 'data', label: '数据', kind: 'input', x: 40, y: 40 }, { id: 'loss', label: '损失', kind: 'loss', x: 240, y: 40 }],
    edges: [{ from: 'data', to: 'loss' }]
  })
  assert.equal(saved.group, '训练')
  const listed = listArchitectureCards(root)
  assert.equal(listed.find((card) => card.id === 'train-flow').group, '训练')

  const plain = saveArchitectureCard(root, {
    id: 'plain-flow',
    nodes: [{ id: 'one', label: '一步' }]
  })
  assert.equal(plain.group, '架构')

  const long = saveArchitectureCard(root, {
    id: 'long-group',
    group: 'x'.repeat(60),
    nodes: [{ id: 'one', label: '一步' }]
  })
  assert.equal(long.group.length, 24)
  assert.equal(long.group, 'x'.repeat(24))
})

test('the panel summarises work items and counts the finished ones', () => {
  const root = makeRoot()
  writePlan(root, { objective: 'test objective', milestone: 'M1', next: 'write the panel' })
  upsertItem(root, { id: 'alpha', title: 'Alpha', owner: 'lead', status: 'in_progress', next: 'do alpha', kind: 'gated', architectures: ['method'] })
  upsertItem(root, { id: 'beta', title: 'Beta', owner: 'builder', status: 'blocked', blocked: 'waiting for the data sample', kind: 'gated' })
  upsertItem(root, { id: 'gamma', title: 'Gamma', owner: 'lead', status: 'in_review', kind: 'gated' })
  upsertItem(root, { id: 'gamma', status: 'done', by: 'user' })
  upsertItem(root, { id: 'alpha-step', title: 'Alpha step', kind: 'internal', parent: 'alpha', status: 'in_progress' })

  const state = buildPanelState(root)
  assert.equal(state.itemsTotal, 4)
  assert.equal(state.finishedItems, 1)
  const alpha = state.cards.find((entry) => entry.id === 'alpha')
  assert.equal(alpha.status, 'in_progress')
  assert.equal(alpha.next, 'do alpha')
  assert.deepEqual(alpha.architectures, ['method'])
  const beta = state.cards.find((entry) => entry.id === 'beta')
  assert.equal(beta.status, 'blocked')
  assert.match(beta.blocked, /data sample/)
  assert.equal(beta.checklistTotal, 0)
  assert.equal(state.cards.find((entry) => entry.id === 'alpha-step').parent, 'alpha')
  assert.equal(state.cards.find((entry) => entry.id === 'gamma').status, 'done')
})

test('a step never outlives its parent in the panel payload', () => {
  const root = makeRoot()
  // Place the parent beyond the old 80-card limit and its step near the front.
  for (let index = 0; index < 80; index += 1) {
    const id = `fill-${String(index).padStart(2, '0')}`
    upsertItem(root, { id, title: `Fill ${index}`, owner: 'builder', status: 'in_progress', kind: 'gated' })
  }
  upsertItem(root, { id: 'late-gate', title: 'Late gate', owner: 'lead', status: 'todo', kind: 'gated' })
  upsertItem(root, { id: 'late-step', title: 'Late step', owner: 'builder', status: 'in_review', kind: 'internal', parent: 'late-gate' })

  /* A step whose parent file is gone stays as it is: there is no parent to
     pull back in, and inventing one would draw a gate that does not exist. */
  const items = path.join(root, '.research', 'worklog', 'items')
  fs.writeFileSync(path.join(items, 'ghost-step.json'), JSON.stringify({
    id: 'ghost-step',
    title: 'Ghost step',
    owner: 'builder',
    status: 'in_review',
    kind: 'internal',
    parent: 'ghost-gate',
    updated: '2000-01-01'
  }))

  const state = buildPanelState(root)
  const ids = state.cards.map((entry) => entry.id)
  assert.equal(state.itemsTotal, 83)
  assert.equal(new Set(ids).size, 83)
  assert.equal(ids.length, state.itemsTotal)
  assert.ok(ids.includes('late-step'), 'the step that made the cut is missing')
  assert.ok(ids.includes('late-gate'), 'the parent of a shipped step is not in the payload')
  const gate = state.cards.find((entry) => entry.id === 'late-gate')
  assert.equal(gate.status, 'todo')
  assert.equal(gate.kind, 'gated')
  assert.equal(state.cards.find((entry) => entry.id === 'ghost-step').parent, 'ghost-gate')
  assert.ok(!ids.includes('ghost-gate'), 'a parent that does not exist on disk was invented')
})


test('deliverables resolve to openable files and http links', () => {
  const root = makeRoot()
  fs.mkdirSync(path.join(root, 'reports'), { recursive: true })
  fs.writeFileSync(path.join(root, 'reports', 'e2.md'), '# E2 report\n')
  upsertItem(root, {
    id: 'e2',
    title: 'E2 report',
    owner: 'writer',
    status: 'todo',
    kind: 'gated',
    deliverables: [
      { label: 'E2 report', path: 'reports/e2.md' },
      { label: 'Missing', path: 'reports/missing.md' },
      { label: 'Upstream', url: 'https://example.org/paper' },
      { label: 'Escape', path: '../outside.md' }
    ]
  })
  const state = buildPanelState(root, { sessionId: 'session-1' })
  const files = state.cards.find((entry) => entry.id === 'e2').deliverables
  assert.equal(files.length, 4)
  assert.equal(files[0].exists, true)
  assert.ok(files[0].url.startsWith('file://'))
  /* The sidebar's file preview claims only a session-scoped address: an
     `absolute` one has no claimant and the click would throw. */
  assert.ok(files[0].address.startsWith('dsh-resource://file/session/session-1/'))
  assert.ok(files[0].address.endsWith('/reports/e2.md'))
  assert.equal(files[0].native, false)
  assert.equal(files[1].exists, false)
  assert.equal(files[1].url, '')
  assert.equal(files[1].address, '')
  assert.equal(files[2].kind, 'url')
  assert.equal(files[2].url, 'https://example.org/paper')
  assert.equal(files[2].address, undefined)
  assert.equal(files[3].exists, false)
  assert.equal(files[3].url, '')
  assert.equal(files[3].address, '')
})

test('a deliverable address stays empty without the session that reads it', () => {
  const root = makeRoot()
  fs.mkdirSync(path.join(root, 'reports'), { recursive: true })
  fs.writeFileSync(path.join(root, 'reports', 'e3.md'), '# E3 report\n')
  upsertItem(root, {
    id: 'e3',
    title: 'E3 report',
    owner: 'writer',
    status: 'todo',
    kind: 'gated',
    deliverables: [{ label: 'E3 report', path: 'reports/e3.md' }]
  })
  const file = buildPanelState(root).cards.find((entry) => entry.id === 'e3').deliverables[0]
  assert.equal(file.exists, true)
  assert.equal(file.address, '')
})

test('a session file address component-encodes the path but keeps a drive colon', () => {
  const address = sessionFileResourceAddress('s 1', 'E:\\Repo dir\\a#b.md')
  assert.equal(address, 'dsh-resource://file/session/s%201/E:/Repo%20dir/a%23b.md')
})

test('checkArchitectureCard audits the laid-out diagram, not stale coordinates', () => {
  const card = normalizeArchitectureCard({
    id: 'audit',
    title: 'Layout audit',
    canvas: { width: 320, height: 200 },
    nodes: [
      { id: 'a', label: 'A', x: 20, y: 20 },
      { id: 'b', label: 'B', x: 40, y: 30 },
      { id: 'c', label: 'C', x: 300, y: 150 },
      { id: 'd', label: 'D', x: 40, y: 120 },
      { id: 'e', label: 'E', x: 200, y: 20 }
    ],
    edges: [
      { from: 'a', to: 'c' },
      { from: 'd', to: 'e' }
    ]
  })
  const audit = checkArchitectureCard(card)
  // The stored coordinates above overlap; the panel draws the computed layout,
  // so the audit must report that layout, which never overlaps or leaves the canvas.
  assert.equal(audit.nodes, 5)
  assert.deepEqual(audit.issues.filter((issue) => ['overlap', 'tight', 'outside'].includes(issue.code)), [])
  for (const box of architectureBoxes(card)) {
    assert.ok(box.x >= 0 && box.y >= 0)
    assert.ok(box.x + box.w <= audit.canvas.width && box.y + box.h <= audit.canvas.height)
  }
})

test('a node keeps the description its hover card shows', () => {
  const root = makeRoot()
  const saved = saveArchitectureCard(root, {
    id: 'hover-card',
    title: 'Hover card',
    group: 'impl',
    nodes: [
      { id: 'a', label: 'Load', description: '  reads the manifest before anything else runs  ' },
      { id: 'b', label: 'Run' }
    ],
    edges: [{ from: 'a', to: 'b' }]
  })
  assert.equal(saved.error, undefined)
  const card = readArchitectureCard(root, 'hover-card')
  const described = card.nodes.find((node) => node.id === 'a')
  assert.equal(described.description, 'reads the manifest before anything else runs')
  assert.equal(card.nodes.find((node) => node.id === 'b').description, '')
})

test('a new overlong description is refused but a legacy one can be saved', () => {
  const root = makeRoot()
  const long = 'x'.repeat(121)
  const rejected = saveArchitectureCard(root, {
    id: 'overlong',
    nodes: [{ id: 'a', label: 'Load', description: long }]
  })
  assert.match(rejected.error, /node "a" description is 121 characters/)

  const cardToo = saveArchitectureCard(root, {
    id: 'overlong-card',
    description: long,
    nodes: [{ id: 'a', label: 'Load' }]
  })
  assert.match(cardToo.error, /card description is 121 characters/)

  const dir = path.join(root, '.research', 'architecture')
  fs.mkdirSync(dir, { recursive: true })
  const legacy = {
    id: 'legacy-hover',
    version: 1,
    title: 'Legacy',
    description: '旧卡片较长的说明'.repeat(20),
    nodes: [{ id: 'a', label: 'Load', description: '旧节点较长的说明'.repeat(16) }],
    edges: [],
    canvas: { width: 320, height: 200 }
  }
  fs.writeFileSync(path.join(dir, `${legacy.id}.json`), JSON.stringify(legacy))
  const previous = readArchitectureCard(root, legacy.id)
  const resaved = saveArchitectureCard(root, { ...previous, notes: [] }, previous.version)
  assert.equal(resaved.error, undefined)
  assert.equal(resaved.nodes[0].description, legacy.nodes[0].description)
})

test('saving a card stores the arranged coordinates', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-save-'))
  const saved = saveArchitectureCard(root, {
    id: 'stored',
    title: 'Stored layout',
    nodes: [
      { id: 'a', label: 'Load data', x: 0, y: 0 },
      { id: 'b', label: 'Model the lattice', x: 0, y: 0 },
      { id: 'c', label: 'Report', x: 0, y: 0 }
    ],
    edges: [{ from: 'a', to: 'b' }, { from: 'b', to: 'c' }]
  })
  assert.equal(saved.error, undefined)
  const stored = readArchitectureCard(root, 'stored')
  const placed = new Map(stored.nodes.map((node) => [node.id, node]))
  assert.ok(placed.get('a').x !== placed.get('b').x || placed.get('a').y !== placed.get('b').y)
  assert.deepEqual(checkArchitectureCard(stored).ok, true)
  assert.ok(stored.canvas.width >= 320 && stored.canvas.height >= 200)
})

test('saving a card stores the routed edge points', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-edges-'))
  const saved = saveArchitectureCard(root, {
    id: 'routed',
    title: 'Routed',
    nodes: [
      { id: 'a', label: 'Load' },
      { id: 'b', label: 'Model' },
      { id: 'c', label: 'Evaluate' }
    ],
    edges: [
      { from: 'a', to: 'b', label: 'feeds' },
      { from: 'b', to: 'c', label: 'reports' }
    ]
  })
  assert.equal(saved.error, undefined)
  const stored = readArchitectureCard(root, 'routed')
  assert.equal(stored.edges.length, 2)
  for (const edge of stored.edges) {
    assert.ok(Array.isArray(edge.points), `edge ${edge.from}->${edge.to} has no points`)
    assert.ok(edge.points.length >= 2)
    assert.equal(typeof edge.points[0].x, 'number')
    assert.equal(typeof edge.points[0].y, 'number')
  }
  assert.equal(stored.edges[0].label, 'feeds')
})

test('the panel lays out an old card that predates measured boxes and edge points', () => {
  const root = makeRoot()
  const dir = path.join(root, '.research', 'architecture')
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'legacy.json'), JSON.stringify({
    id: 'legacy',
    title: 'Legacy',
    group: '方法',
    kind: 'method',
    version: 1,
    canvas: { width: 520, height: 300 },
    nodes: [
      { id: 'a', label: 'Load', kind: 'module', x: 20, y: 20, w: 120, h: 40 },
      { id: 'b', label: 'Model', kind: 'module', x: 20, y: 60, w: 120, h: 40 },
      { id: 'c', label: 'Report', kind: 'output', x: 20, y: 100, w: 120, h: 40 }
    ],
    edges: [
      { from: 'a', to: 'b', label: 'feeds' },
      { from: 'b', to: 'c', label: 'writes' }
    ],
    notes: []
  }))

  const shown = buildPanelState(root).architectures[0]
  assert.equal(shown.id, 'legacy')
  assert.ok(shown.nodes.every((node) => node.w >= ARCH_NODE_TEXT.minW && node.h >= ARCH_NODE_TEXT.minH))
  for (const edge of shown.edges) {
    assert.ok(Array.isArray(edge.points) && edge.points.length >= 2, `edge ${edge.from}->${edge.to} has no points`)
  }
  // The old file stacked all three boxes on x=20; the panel must not draw that.
  assert.notDeepEqual(shown.nodes.map((node) => [node.x, node.y]), [[20, 20], [20, 60], [20, 100]])
})

test('a long chain spreads across the panel instead of a tall strip', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-direction-'))
  const nodes = Array.from({ length: 7 }, (_, index) => ({ id: `n${index}`, label: `Step ${index + 1}` }))
  const saved = saveArchitectureCard(root, {
    id: 'chain',
    title: 'Chain',
    nodes,
    edges: nodes.slice(1).map((node, index) => ({ from: `n${index}`, to: node.id }))
  })
  assert.equal(saved.error, undefined)
  assert.ok(saved.canvas.width > saved.canvas.height, 'a long chain should use the wide panel')
  const xs = saved.nodes.map((node) => node.x)
  assert.ok(xs.every((x, index) => index === 0 || x >= xs[index - 1]))
})

test('architecture cards prefer a left-to-right flow', () => {
  const labels = ['Input', 'Preprocess', 'Feature extraction', 'Classifier', 'Postprocess', 'Output']
  const nodes = labels.map((label, index) => ({ id: `n${index}`, label }))
  const card = normalizeArchitectureCard({
    id: 'wide',
    title: 'Wide',
    nodes,
    edges: nodes.slice(1).map((node, index) => ({ from: `n${index}`, to: node.id }))
  })

  const laid = layoutArchitectureCard(card)
  assert.equal(laid.direction, 'LR')
  assert.ok(laid.canvas.width > laid.canvas.height)
  const xs = laid.nodes.map((node) => node.x)
  assert.ok(xs.every((x, index) => index === 0 || x >= xs[index - 1]))
})

test('the panel mirrors the server box metrics', () => {
  const source = fs.readFileSync(new URL('../panel/client.js', import.meta.url), 'utf8')
  const number = (name) => Number(new RegExp(`const ${name} = (\\d+)`).exec(source)[1])
  assert.equal(number('NODE_FONT'), ARCH_NODE_TEXT.fontSize)
  assert.equal(number('NODE_PAD_X'), ARCH_NODE_TEXT.padX)
  assert.equal(number('NODE_MIN_W'), ARCH_NODE_TEXT.minW)
  assert.equal(number('NODE_MAX_W'), ARCH_NODE_TEXT.maxW)
  assert.equal(number('NODE_LINE_H'), ARCH_NODE_TEXT.lineH)
  assert.equal(number('NODE_MIN_H'), ARCH_NODE_TEXT.minH)
  assert.equal(number('KIND_BADGE_H'), ARCH_NODE_TEXT.badgeH)
  assert.equal(number('KIND_BADGE_GAP'), ARCH_NODE_TEXT.badgeGap)
  const numeric = (name) => Number(new RegExp(`const ${name} = ([0-9.]+)`).exec(source)[1])
  assert.equal(numeric('DESC_FONT'), ARCH_NODE_TEXT.descFont)
  assert.equal(numeric('DESC_LINE_H'), ARCH_NODE_TEXT.descLineH)
  assert.equal(numeric('DESC_GAP'), ARCH_NODE_TEXT.descGap)
  assert.equal(numeric('DESC_MAX_LINES'), ARCH_NODE_TEXT.descMaxLines)
})

test('a description expands the measured node box by its visible lines', () => {
  const bare = architectureNodeBox({ label: 'rung1 5.16M | 实测' })
  const described = architectureNodeBox({
    label: 'rung1 5.16M | 实测',
    description: '在三个随机种子上完成训练，报告均值与标准差，并记录失败样本'
  })
  assert.ok(described.descriptionLines.length > 0)
  const visible = Math.min(ARCH_NODE_TEXT.descMaxLines, described.descriptionLines.length)
  const titleH = Math.min(2, bare.lines.length) * ARCH_NODE_TEXT.lineH
  assert.equal(described.h, Math.max(ARCH_NODE_TEXT.minH, titleH + 14 + ARCH_NODE_TEXT.badgeH + ARCH_NODE_TEXT.badgeGap + visible * ARCH_NODE_TEXT.descLineH + ARCH_NODE_TEXT.descGap))
})

test('a kind badge sits above the title without resizing the box', () => {
  const label = 'load the manifest before training'
  const plain = architectureNodeBox({ label })
  const tagged = architectureNodeBox({ label, kind: 'output' })
  assert.equal(tagged.h, plain.h)
  assert.equal(tagged.w, plain.w)
  const titleH = Math.min(2, plain.lines.length) * ARCH_NODE_TEXT.lineH
  assert.equal(plain.h, Math.max(ARCH_NODE_TEXT.minH, titleH + 14 + ARCH_NODE_TEXT.badgeH + ARCH_NODE_TEXT.badgeGap))
})

test('arrangeArchitectureCard lays a card out without overlaps and grows the canvas', () => {
  const card = normalizeArchitectureCard({
    id: 'flow',
    title: 'Flow',
    canvas: { width: 320, height: 200 },
    nodes: [
      { id: 'a', label: 'Load data', x: 10, y: 10 },
      { id: 'b', label: 'Model the lattice', x: 12, y: 12 },
      { id: 'c', label: 'Audit', x: 14, y: 14 },
      { id: 'd', label: 'Report', x: 16, y: 16 }
    ],
    edges: [
      { from: 'a', to: 'b' },
      { from: 'b', to: 'c' },
      { from: 'b', to: 'd' }
    ]
  })
  const arranged = arrangeArchitectureCard(card)
  assert.deepEqual([...arranged.moved].sort(), ['a', 'b', 'c', 'd'])
  const sorted = arrangeArchitectureCard(card).nodes
  const laid = normalizeArchitectureCard({ ...card, nodes: sorted, canvas: arranged.canvas }, card)
  const audit = checkArchitectureCard(laid)
  assert.equal(audit.ok, true, JSON.stringify(audit.issues))
  assert.equal(laid.edges.length, 3)
  assert.ok(arranged.canvas.width > 320 || arranged.canvas.height > 200)
  // Longest path: a -> b -> c/d, so c and d share one column (or row).
  const byId = new Map(laid.nodes.map((node) => [node.id, node]))
  const ahead = (left, right) => left.x < right.x || left.y < right.y
  assert.ok(ahead(byId.get('a'), byId.get('b')))
  assert.ok(byId.get('c').x === byId.get('d').x || byId.get('c').y === byId.get('d').y)
})
