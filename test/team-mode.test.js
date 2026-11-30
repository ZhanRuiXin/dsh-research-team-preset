import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

process.env.DSH_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-teammode-'))
const workdir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-teammode-cwd-'))

const { apply: applyPanel } = await import('../plugin/index.js')
const { apply: applySpawn } = await import('../plugin/modeled-teammates.js')
const { isLeadRoot, leadToolDenial } = await import('../plugin/lead-gate.js')

function makeTeams() {
  const calls = []
  return {
    enabled: false,
    calls,
    isEnabled() {
      return this.enabled
    },
    async setEnabled(agent, value) {
      this.enabled = value
      calls.push({ id: agent.id, value })
    }
  }
}

function baseCtx(teams, handlers) {
  const tools = {}
  const restricted = []
  const released = []
  const agent = {
    id: 's1',
    session: { header: { agentPreset: 'research-team', origin: 'startup', cwd: workdir }, append() {} }
  }
  const ctx = {
    systemPrompt: { section() { return () => {} } },
    tools: {
      register(definition) {
        tools[definition.name] = definition
        return () => {}
      },
      restrict(definition) {
        restricted.push(definition)
        return () => { released.push(definition) }
      },
      guard() {
        return () => {}
      }
    },
    workspaceRegistry: { async resolveByPath() { return undefined } },
    agents: { get: (id) => (id === 's1' ? agent : undefined) },
    webServer: { register() { return () => {} } },
    subagents: {
      async startActivation(spec) {
        return { childId: 'child-1', name: spec.name ?? 'agent-1' }
      }
    },
    sandboxPolicy: {
      defaultMode: 'workspace-write',
      overrideOf() { return undefined },
      resolve() { return { mode: 'workspace-write' } }
    },
    on(event, fn) {
      handlers.set(event, fn)
      return () => {}
    },
    get(name) {
      return name === 'agentTeams' ? teams : undefined
    }
  }
  agent.ctx = ctx
  return { ctx, tools, agent, restricted, released }
}

test('a Research Team session turns team collaboration on', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, agent } = baseCtx(teams, handlers)
  applyPanel(ctx)
  const handler = handlers.get('agent/created')
  assert.equal(typeof handler, 'function')
  handler({ agent })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(teams.calls, [{ id: 's1', value: true }])
})

test('a creation-mode root keeps its tools and stays out of Team mode', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, restricted } = baseCtx(teams, handlers)
  applyPanel(ctx)
  const handler = handlers.get('agent/created')
  handler({ agent: { id: 'other', session: { header: { agentPreset: 'creation', origin: 'startup' } } } })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(teams.calls, [])
  assert.deepEqual(restricted, [])
  handler({ agent: { id: 'child', session: { header: { agentPreset: 'research-team', origin: 'subagent' } } } })
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(teams.calls, [])
  assert.deepEqual(restricted, [])
})

test('the spawn tool turns team collaboration on before it activates', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, tools, agent } = baseCtx(teams, handlers)
  applySpawn(ctx, { enabled: true, freshProvider: 'spawn', forkProvider: 'fork' })
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'researcher', description: 'Literature search', prompt: 'Draft the evidence table.' },
    { agent, signal: new AbortController().signal }
  )
  assert.deepEqual(teams.calls, [{ id: 's1', value: true }])
  assert.equal(result.member.id, 'child-1')
})

test('selecting the preset after creation turns team collaboration on', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx } = baseCtx(teams, handlers)
  applyPanel(ctx)
  handlers.get('agent-preset/selected')('s1', 'research-team')
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(teams.calls, [{ id: 's1', value: true }])
})

test('selecting research-team marks a creation session and selecting away releases it', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, agent, restricted, released } = baseCtx(teams, handlers)
  agent.session.header.agentPreset = 'creation'
  applyPanel(ctx)

  assert.equal(isLeadRoot(agent), false)
  handlers.get('agent-preset/selected')('s1', 'research-team')
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.deepEqual(teams.calls, [{ id: 's1', value: true }])
  assert.equal(isLeadRoot(agent), true)
  assert.equal(restricted.length > 0, true)

  const before = restricted.length
  handlers.get('agent-preset/selected')('s1', 'creation')
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(isLeadRoot(agent), false)
  assert.equal(restricted.length, before)
  assert.equal(released.length, 1, 'switching away must hand the tools back')
})

test('the first research_project call enables team collaboration as well', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, tools, agent } = baseCtx(teams, handlers)
  applyPanel(ctx)
  await tools.research_project.execute({}, { agent })
  assert.deepEqual(teams.calls, [{ id: 's1', value: true }])
})

test('a session switched away from the preset is not gated by its creation header', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, agent } = baseCtx(teams, handlers)
  let live = 'research-team'
  ctx.get = (name) => {
    if (name === 'agentPresets') return { presetForSession: () => live }
    return name === 'agentTeams' ? teams : undefined
  }
  applyPanel(ctx)
  assert.equal(agent.session.header.agentPreset, 'research-team')
  assert.equal(isLeadRoot(agent), true)
  assert.match(leadToolDenial({ name: 'write', args: {}, agent }), /does not write files or run commands/)

  live = 'standard'
  assert.equal(isLeadRoot(agent), false)
  assert.equal(leadToolDenial({ name: 'write', args: {}, agent }), undefined)
})

test('the composed preset is read before the selection projection', async () => {
  const teams = makeTeams()
  const handlers = new Map()
  const { ctx, agent } = baseCtx(teams, handlers)
  ctx.get = (name) => {
    if (name === 'agentPresets') {
      return { composedPreset: () => 'standard', presetForSession: () => 'research-team' }
    }
    return name === 'agentTeams' ? teams : undefined
  }
  applyPanel(ctx)
  assert.equal(isLeadRoot(agent), false)
})
