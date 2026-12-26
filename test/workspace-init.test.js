/**
 * `research_workspace_init` is the only durable-tracking bootstrap the preset
 * tells a session to run, so two properties matter across sessions: the
 * scaffold appears once, and a second call never overwrites the stored record.
 *
 * The stored record is `.research/worklog/plan.json`. There is no generated
 * markdown mirror, and a legacy `worklog/` is reported for research_migrate
 * rather than imported here, because that import is lossy.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const { initWorkspace } = await import('../plugin/index.js')
const { workspaceDirectory, workspaceOfSession } = await import('../plugin/workspace-path.js')

test('workspaceDirectory resolves the default environment through the registry', () => {
  const asked = []
  const ctx = {
    workspaceRegistry: {
      environments: {
        mainDirectory(id) {
          asked.push(id)
          return id === 'env-one' ? '/work/one' : undefined
        },
      },
    },
  }
  assert.equal(workspaceDirectory(ctx, { defaultEnvironmentId: 'env-one', path: '/legacy' }), '/work/one')
  assert.equal(workspaceDirectory(ctx, { defaultEnvironmentId: 'env-missing' }), undefined)
  assert.equal(workspaceDirectory(ctx, { path: '/legacy-only' }), undefined)
  assert.equal(workspaceDirectory(ctx, null), undefined)
  assert.deepEqual(asked, ['env-one', 'env-missing'])
})

test('workspaceOfSession prefers the workspace that accounts for the session id', async () => {
  const calls = []
  const owner = { id: 'ws-two', defaultEnvironmentId: 'env-two' }
  const ctx = {
    workspaceRegistry: {
      resolveBySession(id) {
        calls.push(['session', id])
        return id === 'sess-two' ? owner : undefined
      },
      async resolveByPath(dir) {
        calls.push(['path', dir])
        return { id: 'ws-one', defaultEnvironmentId: 'env-one' }
      },
    },
  }
  assert.equal(await workspaceOfSession(ctx, 'sess-two', '/work/shared'), owner)
  assert.deepEqual(calls, [['session', 'sess-two']])

  // Several workspaces may share one directory; a session no workspace accounts
  // for still falls back to the first workspace starting in its cwd.
  calls.length = 0
  assert.deepEqual(await workspaceOfSession(ctx, 'sess-unknown', '/work/shared'), { id: 'ws-one', defaultEnvironmentId: 'env-one' })
  assert.deepEqual(calls, [['session', 'sess-unknown'], ['path', '/work/shared']])
})

test('workspaceOfSession stays optional outside the 0.4 registry', async () => {
  assert.equal(await workspaceOfSession({}, 'sess-one', '/work/one'), undefined)
  assert.equal(await workspaceOfSession({ workspaceRegistry: { resolveByPath: async () => undefined } }, '', '/work/one'), undefined)
})

test('initWorkspace creates the worklog store and seeds the objective', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-worklog-'))
  try {
    const result = await initWorkspace(dir, 'settle the pilot question')
    assert.ok(result.created.includes('.research/worklog/plan.json'), `created: ${result.created.join(', ')}`)
    const planFile = path.join(dir, '.research', 'worklog', 'plan.json')
    assert.ok(fs.existsSync(planFile))
    assert.equal(JSON.parse(fs.readFileSync(planFile, 'utf8')).objective, 'settle the pilot question')
    // No second surface: nothing is rendered beside the store.
    assert.equal(fs.existsSync(path.join(dir, 'worklog')), false)
    assert.equal(fs.existsSync(path.join(dir, 'docs')), false)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('a second call keeps the stored plan and does not reset it', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-worklog-'))
  try {
    await initWorkspace(dir, 'first objective')
    const planFile = path.join(dir, '.research', 'worklog', 'plan.json')
    const before = fs.readFileSync(planFile, 'utf8')

    const second = await initWorkspace(dir, 'second objective')
    assert.deepEqual(second.created, [])
    assert.ok(second.notes.includes('worklog: the JSON store already exists; nothing was overwritten'))
    assert.equal(fs.readFileSync(planFile, 'utf8'), before)
    assert.equal(JSON.parse(fs.readFileSync(planFile, 'utf8')).objective, 'first objective')
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('initWorkspace reports a legacy worklog instead of importing it lossily', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-worklog-'))
  try {
    fs.mkdirSync(path.join(dir, 'worklog'), { recursive: true })
    fs.writeFileSync(path.join(dir, 'worklog', 'PLAN.md'), '# PLAN\n\n- objective: legacy goal\n- milestone: M1\n- next: write the gate\n', 'utf8')
    fs.writeFileSync(
      path.join(dir, 'worklog', 'INDEX.md'),
      '| id | title | owner | status | updated | next |\n| --- | --- | --- | --- | --- | --- |\n| t-abc | gate one | lead | in_progress | 2026-11-01 | finish it |\n',
      'utf8'
    )

    const result = await initWorkspace(dir, 'ignored')
    assert.ok(result.notes.some((note) => note.includes('research_migrate op=scan')), `notes: ${result.notes.join(' | ')}`)
    // The legacy files are untouched and the JSON store holds only the seed.
    assert.ok(fs.existsSync(path.join(dir, 'worklog', 'PLAN.md')))
    assert.ok(fs.existsSync(path.join(dir, 'worklog', 'INDEX.md')))
    assert.equal(fs.existsSync(path.join(dir, '.research', 'worklog', 'items')), false)
    assert.ok(!fs.existsSync(path.join(dir, '.research', 'worklog', 'legacy')))
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
