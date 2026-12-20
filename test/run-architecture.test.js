import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as api from '../plugin/index.js'
import { buildReminder } from '../plugin/reminder.js'

const ready = { codeReady: true, configReady: true, launcherReady: true, reviewReady: true }
const run = 'trial'
const card = { id: 'model', nodes: [{ id: 'input' }] }

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'run-architecture-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  assert.equal(api.saveArchitectureCard(root, card).version, 1)
  return root
}

function admit(root) {
  api.registerRun(root, { run, resource: 'gpu', architectures: ['model'] })
  api.setRunApproval(root, run, 'approved')
  assert.equal(api.prepareRun(root, { run, ...ready }).prepared, true)
  assert.equal(api.startRun(root, { run }, true).allowed, true)
}

test('invalid and archived architecture IDs cannot create a run or replace a binding', t => {
  const root = project(t)
  api.saveArchitectureCard(root, { ...card, id: 'old' })
  api.setArchitectureArchived(root, 'old', true)
  for (const architectures of ['model', [null], ['../model'], ['old'], ['model', 'missing']]) {
    assert.match(api.registerRun(root, { run, architectures }).error, /architectur/i)
  }
  admit(root)
  assert.match(api.prepareRun(root, { run, architectures: ['old'] }).error, /archived/i)
  assert.deepEqual(api.buildPanelState(root).runs[0].architectureRefs, [{ id: 'model', version: 1 }])
})

test('card changes block preflight, launch, dispatch and reminders until explicitly rebound and reviewed', t => {
  const root = project(t)
  admit(root)
  assert.equal(api.saveArchitectureCard(root, { ...card, title: 'New model' }, 1).version, 2)
  const error = api.startRun(root, { run }, true).error
  assert.match(error, /model.*v1.*v2.*prepare/i)
  assert.equal(api.startRun(root, { run, reconcile: true, evidence: 'log', startedAt: new Date().toISOString() }).error, error)
  const panel = api.buildPanelState(root)
  assert.equal(panel.runs[0].prepared, false)
  assert.equal(panel.pipeline.resources[0].dispatch, '')
  assert.equal(panel.pipeline.resources[0].blocked[0].reason, error)
  assert.doesNotMatch(buildReminder(root), /Dispatch first/)
  assert.match(api.renderExperiment(panel), /model@v1/)
  assert.match(api.prepareRun(root, { run, ...ready }).error, /prepare/)
  const rebound = api.prepareRun(root, { run, architectures: ['model'] })
  assert.deepEqual(rebound.architectureRefs, [{ id: 'model', version: 2 }])
  assert.equal(rebound.reviewReady, false)
  assert.equal(rebound.prepared, false)
  assert.match(api.startRun(root, { run }, true).error, /prepared/)
  assert.equal(api.prepareRun(root, { run, reviewReady: true }).prepared, true)
  assert.equal(api.startRun(root, { run }).state, 'running')
  assert.match(api.prepareRun(root, { run, architectures: [] }).error, /running/)
  assert.deepEqual(api.prepareRun(root, { run, eta: 'soon' }).architectureRefs, rebound.architectureRefs)
})

test('missing or malformed frozen references cannot silently become unbound', t => {
  const root = project(t)
  admit(root)
  const file = path.join(root, 'runs', run, 'manifest.json')
  const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
  for (const architectureRefs of [null, [null], [{ id: 'model' }], [{ id: 'model', version: { toString: null } }], [{ id: 'missing', version: 1 }]]) {
    fs.writeFileSync(file, JSON.stringify({ ...manifest, architectureRefs }))
    assert.match(api.startRun(root, { run }, true).error, /architectur/i)
    assert.equal(api.buildPanelState(root).pipeline.resources[0].ready, 0)
  }
})

test('an archived pin yields the queue to a ready successor and never changes the original manifest', t => {
  const root = project(t)
  admit(root)
  api.registerRun(root, { run: 'next', resource: 'gpu', priority: -1 })
  api.setRunApproval(root, 'next', 'approved')
  api.prepareRun(root, { run: 'next', ...ready })
  api.setArchitectureArchived(root, 'model', true)
  assert.match(api.startRun(root, { run }, true).error, /archived/)
  assert.match(api.startRun(root, { run }).error, /archived/)
  assert.equal(api.startRun(root, { run: 'next' }, true).allowed, true)
  assert.match(buildReminder(root), /Dispatch first after verification: "next"/)
  api.setArchitectureArchived(root, 'model', false)
  assert.equal(api.startRun(root, { run }, true).allowed, true)
})

test('legacy runs remain launchable, but adding a binding requires readiness even without a resource', t => {
  const root = project(t)
  api.registerRun(root, { run })
  api.setRunApproval(root, run, 'approved')
  assert.equal(api.startRun(root, { run }, true).allowed, true)
  const bound = api.prepareRun(root, { run, architectures: ['model'] })
  assert.match(api.renderExperiment(bound), /model@v1/)
  assert.match(api.startRun(root, { run }, true).error, /prepared/)
  assert.equal(api.prepareRun(root, { run, ...ready }).prepared, true)
  assert.equal(api.startRun(root, { run }, true).allowed, true)
})
