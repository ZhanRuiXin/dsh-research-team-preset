/**
 * Tests for the external-collaborator module.
 *
 * The module drives an Agent Client Protocol CLI over stdio. A real CLI is not
 * available in CI, so `test/fixtures/fake-acp.mjs` speaks the same protocol and
 * keeps its sessions in a file: a turn resumed by a second process still
 * remembers the first, which is the property the whole design rests on.
 *
 * Everything below runs the real `apply()` with the real tool registrations,
 * so the framing, the ledger, the transcripts and the permission policy are
 * all exercised rather than mocked.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const fixture = path.join(here, 'fixtures', 'fake-acp.mjs')

const project = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-external-'))
process.env.DSH_CODEX_ACP = fixture
process.env.FAKE_ACP_STATE = path.join(project, 'fake-acp-state.json')

const { apply, listExternalCollaborators, readExternalCollaborator } = await import('../plugin/external.js')

const registered = new Map()
const ctx = {
  tools: { register(tool) { registered.set(tool.name, tool) } },
  effect(fn) { fn() },
  workspaceRegistry: { async resolveByPath() { return undefined } }
}
apply(ctx)

const cwd = { agent: { session: { header: { cwd: project } } } }

/** Call a registered tool the way the host would. */
function call(name, args, extra = {}) {
  const tool = registered.get(name)
  assert.notEqual(tool, undefined, `tool ${name} is not registered`)
  return tool.execute(args, { ...cwd, ...extra })
}

/** Render a tool result to the text a session would show. */
function render(name, args, value) {
  return registered.get(name).output.render(args, value)[0].text
}

function ledger(id) {
  const file = path.join(project, '.research', 'external', id, 'session.json')
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function transcriptOf(value) {
  const file = path.join(project, ...value.transcript.split('/'))
  return fs.readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line))
}

test('registers the six external tools', () => {
  const names = [...registered.keys()].filter((name) => name.startsWith('research_external_'))
  assert.deepEqual(names.sort(), [
    'research_external_delete',
    'research_external_list',
    'research_external_read',
    'research_external_send',
    'research_external_spawn',
    'research_external_stop'
  ])
})

test('spawn runs one turn, writes the ledger and the transcript', async () => {
  const value = await call('research_external_spawn', { engine: 'codex', task: 'first task', label: 'prober' })
  assert.equal(value.ok, true, value.error)
  assert.equal(value.id, 'ext-01')
  assert.equal(value.turn, 1)
  assert.equal(value.stopReason, 'end_turn')
  assert.match(value.answer, /^seen: first task$/)
  assert.equal(value.transcript, '.research/external/ext-01/0001.jsonl')

  const entry = ledger('ext-01')
  assert.equal(entry.engine, 'codex')
  assert.equal(entry.label, 'prober')
  assert.equal(entry.turns, 1)
  assert.equal(entry.status, 'idle')
  assert.equal(entry.sessionId, 'fake-1')

  const lines = transcriptOf(value)
  assert.equal(lines[0].type, 'header')
  assert.equal(lines[0].turn, 1)
  assert.equal(lines[0].task, 'first task')
  const result = lines.find((line) => line.type === 'result')
  assert.equal(result.stopReason, 'end_turn')
  assert.match(result.sha256, /^[0-9a-f]{64}$/)
  assert.match(result.answer, /^seen: first task$/)
})

test('send resumes the CLI session, so the second turn remembers the first', async () => {
  const value = await call('research_external_send', { id: 'ext-01', task: 'second task' })
  assert.equal(value.ok, true, value.error)
  assert.equal(value.turn, 2)
  assert.match(value.answer, /^seen: first task, second task$/)
  assert.equal(value.sessionId, 'fake-1', 'a resume must reuse the session the CLI handed back')
  assert.equal(ledger('ext-01').turns, 2)
})

test('read returns a finished turn without starting a new one', async () => {
  const value = await call('research_external_read', { id: 'ext-01' })
  assert.equal(value.ok, true, value.error)
  assert.equal(value.turn, 2)
  assert.match(value.answer, /^seen: first task, second task$/)
  assert.equal(ledger('ext-01').turns, 2, 'a read must not advance the ledger')

  const first = await call('research_external_read', { id: 'ext-01', turn: 1 })
  assert.equal(first.turn, 1)
  assert.match(first.answer, /^seen: first task$/)

  const tailed = await call('research_external_read', { id: 'ext-01', turn: 1, tail: 5 })
  assert.equal(Array.isArray(tailed.tail), true)
  const raw = fs.readFileSync(path.join(project, '.research', 'external', 'ext-01', '0001.jsonl'), 'utf8')
  const expected = raw.split('\n').filter((line) => line.trim() !== '').length
  assert.equal(tailed.tail.length, Math.min(expected, 5))
  assert.equal(JSON.parse(tailed.tail[tailed.tail.length - 1]).type, 'result')
})

test('a read-only collaborator refuses a write and records the refusal', async () => {
  const value = await call('research_external_spawn', {
    engine: 'codex',
    task: 'please WRITE the file',
    permission: 'read-only'
  })
  assert.equal(value.ok, true, value.error)
  assert.match(value.answer, /write-refused$/)
  assert.equal(value.permissions.length, 1)
  assert.equal(value.permissions[0].allowed, false)
  assert.equal(value.permissions[0].kind, 'edit')
  assert.match(value.permissions[0].title, /write_to_file/)
  assert.equal(value.permissions[0].optionId, 'reject-once')

  const lines = transcriptOf(value)
  const event = lines.find((line) => line.method === 'session/request_permission')
  assert.notEqual(event, undefined, 'the request must be in the transcript')
  assert.equal(event.decision.allowed, false)
})

test('an auto collaborator allows the same write and records the decision', async () => {
  const value = await call('research_external_spawn', {
    engine: 'codex',
    task: 'please WRITE the file',
    permission: 'auto'
  })
  assert.equal(value.ok, true, value.error)
  assert.match(value.answer, /write-allowed$/)
  assert.equal(value.permissions[0].allowed, true)
  assert.equal(value.permissions[0].optionId, 'allow-once')
})

test('a read-only collaborator still reads', async () => {
  const value = await call('research_external_spawn', {
    engine: 'codex',
    task: 'please READ the file',
    permission: 'read-only'
  })
  assert.equal(value.ok, true, value.error)
  assert.equal(value.permissions.length, 0, 'a read raises no permission request')
  assert.equal(value.toolCalls.some((entry) => entry.name === 'read_file'), true)
})

test('the rendered turn shows the answer, the tools and the transcript path', () => {
  const text = render('research_external_read', { id: 'ext-01' }, {
    ok: true,
    id: 'ext-01',
    turn: 2,
    stopReason: 'end_turn',
    answer: 'seen: first task, second task',
    transcript: '.research/external/ext-01/0002.jsonl'
  })
  assert.match(text, /^ext-01 · turn 2 · end_turn/m)
  assert.match(text, /seen: first task, second task/)
  assert.match(text, /transcript: \.research\/external\/ext-01\/0002\.jsonl/)
})

test('list reports every collaborator with its engine and status', async () => {
  const value = await call('research_external_list', {})
  assert.equal(Array.isArray(value.collaborators), true)
  assert.equal(value.collaborators.length, 4)
  const first = value.collaborators.find((row) => row.id === 'ext-01')
  assert.equal(first.engine, 'codex')
  assert.equal(first.label, 'prober')
  assert.equal(first.running, false)
  const text = render('research_external_list', {}, value)
  assert.match(text, /4 external collaborators/)
  assert.match(text, /ext-01 · prober · codex/)
  assert.equal(render('research_external_list', {}, { collaborators: [] }), 'No external collaborators in this project.')
})

test('the panel view exposes the same rows', () => {
  const rows = listExternalCollaborators(project)
  assert.equal(rows.length, 4)
  assert.equal(rows.every((row) => row.running === false), true)
  assert.equal(readExternalCollaborator(project, 'ext-01').label, 'prober')
  assert.equal(readExternalCollaborator(project, 'ext-99'), undefined)
})

test('a background turn is reported as running and can be read afterwards', async () => {
  const spawned = await call('research_external_spawn', {
    engine: 'codex',
    task: 'slow background task',
    label: 'background',
    wait: false
  })
  assert.equal(spawned.ok, true, spawned.error)
  assert.equal(spawned.status, 'running')

  const id = spawned.id
  for (let attempt = 0; attempt < 200; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 25))
    const read = await call('research_external_read', { id })
    if (read.ok === true) {
      assert.match(read.answer, /^seen: slow background task$/)
      break
    }
    assert.equal(attempt < 199, true, 'the background turn never finished')
  }
})

test('delete removes the ledger and the transcripts', async () => {
  const value = await call('research_external_delete', { id: 'ext-05' })
  assert.equal(value.id, 'ext-05')
  assert.equal(fs.existsSync(path.join(project, '.research', 'external', 'ext-05')), false)
  const list = await call('research_external_list', {})
  assert.equal(list.collaborators.length, 4)
})

test('an unknown collaborator is reported, not thrown', async () => {
  const read = await call('research_external_read', { id: 'ext-99' })
  assert.match(read.error, /no external collaborator "ext-99"/)
  const stopped = await call('research_external_stop', { id: 'ext-99' })
  assert.match(stopped.error, /no external collaborator "ext-99"/)
})

test('an unknown engine is refused before anything is written', async () => {
  const value = await call('research_external_spawn', { engine: 'gemini', task: 'do a thing' })
  assert.equal(value.ok, false)
  assert.match(value.error, /unknown engine "gemini"/)
  assert.equal(fs.existsSync(path.join(project, '.research', 'external', 'ext-06')), false)
})

test('a missing task is refused', async () => {
  const value = await call('research_external_spawn', { engine: 'codex', task: '   ' })
  assert.equal(value.ok, false)
  assert.match(value.error, /task is required/)
})

test('the roster shows external collaborators beside the members', async () => {
  const { teamRoster } = await import('../plugin/index.js')
  const lead = { id: 'lead-agent', status: 'running', options: {} }
  const rosterCtx = {
    agents: { get: (id) => (id === 'lead-agent' ? lead : undefined) },
    subagents: { rootOf: () => lead, async listDescendants() { return [] } },
    workspaceRegistry: { archivedSessionIds: [] }
  }
  const rows = await teamRoster(rosterCtx, 'lead-agent', [], project)
  assert.equal(rows[0].role, 'lead')
  const external = rows.filter((row) => row.role === 'external')
  assert.equal(external.length, 4)
  const first = external.find((row) => row.id === 'ext-01')
  assert.equal(first.name, 'prober')
  assert.equal(first.engine, 'codex')
  assert.equal(first.status, 'inactive')
  assert.equal(first.modelSource, 'external')
  assert.equal(first.item, null)
  // The panel knows four statuses only; anything else silently reads as idle.
  for (const row of external) assert.ok(['running', 'inactive', 'provisioning', 'failed'].includes(row.status))
  // A row must never claim to be a session child or a legacy entry.
  for (const row of external) {
    assert.equal(row.legacy, undefined)
    assert.notEqual(row.role, 'teammate')
  }
})

test('an archived collaborator stays off the roster', async () => {
  const { teamRoster } = await import('../plugin/index.js')
  const file = path.join(project, '.research', 'external', 'ext-02', 'session.json')
  const entry = JSON.parse(fs.readFileSync(file, 'utf8'))
  fs.writeFileSync(file, JSON.stringify({ ...entry, archived: true }))
  const lead = { id: 'lead-agent', status: 'running', options: {} }
  const rosterCtx = {
    agents: { get: (id) => (id === 'lead-agent' ? lead : undefined) },
    subagents: { rootOf: () => lead, async listDescendants() { return [] } },
    workspaceRegistry: { archivedSessionIds: [] }
  }
  const rows = await teamRoster(rosterCtx, 'lead-agent', [], project)
  assert.equal(rows.some((row) => row.id === 'ext-02'), false)
  fs.writeFileSync(file, JSON.stringify(entry))
})

/**
 * codex-acp takes per-session startup overrides from `_meta.codex.config`, and
 * a collaborator's permission level has to reach that map or the CLI's own
 * config.toml decides the sandbox for every session on the machine. Probed
 * against codex-acp 1.13.0: workspace-write stopped the write prompt inside
 * the workspace, read-only restored it.
 */
test('the codex sandbox follows the collaborator permission', async () => {
  const auto = await call('research_external_spawn', { engine: 'codex', task: 'auto turn' })
  assert.equal(auto.sandbox, 'workspace-write')
  const readOnly = await call('research_external_spawn', { engine: 'codex', task: 'read-only turn', permission: 'read-only' })
  assert.equal(readOnly.sandbox, 'read-only')
  assert.equal(ledger(readOnly.id).sandbox, 'read-only')
  assert.equal(transcriptOf(readOnly)[0].sandbox, 'read-only')
  const rendered = render('research_external_spawn', {}, auto)
  assert.match(rendered, /sandbox: workspace-write/)
})

test('a codex resume re-applies the sandbox, and other engines carry no _meta', async () => {
  const state = JSON.parse(fs.readFileSync(process.env.FAKE_ACP_STATE, 'utf8'))
  assert.deepEqual(state.lastNewMeta, { codex: { config: { sandbox_mode: 'read-only' } } }, 'the last session/new was the read-only one')

  const value = await call('research_external_send', { id: 'ext-01', task: 'resumed task' })
  assert.equal(value.ok, true, value.error)
  const after = JSON.parse(fs.readFileSync(process.env.FAKE_ACP_STATE, 'utf8'))
  assert.deepEqual(after.lastResumeMeta, { codex: { config: { sandbox_mode: 'workspace-write' } } }, 'a resume must re-apply the sandbox: every turn is a new process')
  assert.equal(value.sandbox, 'workspace-write')
})

test('only the codex channel maps a permission onto a sandbox', async () => {
  const { sessionMeta } = await import('../plugin/external.js')
  assert.deepEqual(sessionMeta('codex', 'auto'), { codex: { config: { sandbox_mode: 'workspace-write' } } })
  assert.deepEqual(sessionMeta('codex', 'read-only'), { codex: { config: { sandbox_mode: 'read-only' } } })
  // An unknown policy must not silently widen the sandbox.
  assert.deepEqual(sessionMeta('codex', 'whatever'), { codex: { config: { sandbox_mode: 'workspace-write' } } })
  // agy and claude have no equivalent channel, so they must not receive one.
  assert.equal(sessionMeta('agy', 'auto'), undefined)
  assert.equal(sessionMeta('claude', 'read-only'), undefined)
})

test('agy carries the permission level in its ACP mode', async () => {
  const { sessionMode } = await import('../plugin/external.js')
  assert.equal(sessionMode('agy', 'read-only'), 'plan')
  assert.equal(sessionMode('agy', 'auto'), 'auto')
  // danger-full-access has no stronger agy level; auto is already "proceed".
  assert.equal(sessionMode('agy', 'danger-full-access'), 'auto')
  assert.equal(sessionMode('codex', 'read-only'), undefined)
  assert.equal(sessionMode('claude', 'auto'), undefined)
})
