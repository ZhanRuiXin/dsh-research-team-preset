/**
 * Regression tests for the restart bug: after DSH reopens, every teammate
 * inherited the Lead route until the settings page was saved once.
 *
 * The route lookup used to read only the in-process store that the host
 * settings plugin fills. A modeled spawn that ran while that store was still
 * empty resolved no route, spawned without agent options, and inherited the
 * Lead route with nothing in the result saying why. These tests drive the real
 * `apply()` with the store untouched, so only the settings file can supply the
 * routes.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-test-'))
process.env.DSH_HOME = home

const { matchRoleName, modelForRole } = await import('../plugin/settings-store.js')
const { readRouteTable, settingsPath, SETTINGS_FILE_NAME } = await import('../plugin/settings-file.js')
const { apply } = await import('../plugin/modeled-teammates.js')
const { readTeamMembers, teamRoster } = await import('../plugin/index.js')
const { upsertItem } = await import('../plugin/worklog.js')

const ROUTES = {
  advisor: { provider: 'openai-codex', model: 'gpt-6-astra', reasoningEffort: 'high' },
  designer: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'max' },
  researcher: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'high' },
  data: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'high' },
  builder: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'max' },
  runner: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'high' },
  reviewer: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'max' },
  writer: { provider: 'commandcode', model: 'deepseek-v4.1-flash', reasoningEffort: 'max' }
}

// Mirrors @deepseek-ai/dsh-typert-protocol isRemoteJsonValue: a tool output
// that nests undefined, NaN, -0, a non-plain prototype or an array hole is
// rejected by the host before the model ever sees it.
function isRemoteJsonValue(value, ancestors = new Set()) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true
  if (typeof value === 'number') return Number.isFinite(value) && !Object.is(value, -0)
  if (typeof value !== 'object') return false
  if (ancestors.has(value)) return false
  ancestors.add(value)
  try {
    if (Array.isArray(value)) {
      if (Object.getPrototypeOf(value) !== Array.prototype || Reflect.ownKeys(value).length !== value.length + 1) return false
      for (let index = 0; index < value.length; index += 1) {
        if (!Object.hasOwn(value, index) || !isRemoteJsonValue(value[index], ancestors)) return false
      }
      return true
    }
    const prototype = Object.getPrototypeOf(value)
    if (prototype !== Object.prototype && prototype !== null) return false
    for (const key of Reflect.ownKeys(value)) {
      if (typeof key !== 'string') return false
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      if (descriptor?.enumerable !== true || !isRemoteJsonValue(Reflect.get(value, key), ancestors)) return false
    }
    return true
  } finally {
    ancestors.delete(value)
  }
}

function writeSettingsFile(body, { bom = false } = {}) {
  const file = settingsPath()
  const json = typeof body === 'string' ? body : JSON.stringify(body)
  fs.writeFileSync(file, bom ? `\ufeff${json}` : json)
  return file
}

function v2File(routes = ROUTES) {
  return { version: 2, activeProfileId: 'p-test', profiles: [{ id: 'p-test', name: 'GPT + Deepseek', roles: routes }] }
}

/**
 * Cordis refuses a bare `ctx.sandboxPolicy` read from a fiber that did not
 * `inject` the service: the property access throws instead of yielding
 * `undefined`, and only `ctx.get(name, false)` reads the store without that
 * requirement. These fakes reproduce that contract, so a regression back to
 * `ctx.sandboxPolicy` fails here instead of silently downgrading a teammate.
 */
function serviceSurface(services) {
  return {
    get(name, strict = true) {
      const service = services[name]
      if (service === undefined && strict) return undefined
      return service
    }
  }
}

function sandboxPolicySurface(policy) {
  return serviceSurface({ sandboxPolicy: policy })
}

/** Make each named service throw on a bare read, the way Cordis does without `inject`. */
function sealServices(ctx, names) {
  for (const name of names) {
    Object.defineProperty(ctx, name, {
      get() {
        throw new Error(`cannot get property "${name}" without inject`)
      }
    })
  }
  return ctx
}

function sealedSandboxPolicy(ctx) {
  return sealServices(ctx, ['sandboxPolicy'])
}

/**
 * Fake Cordis context that records tool definitions, spawn activations, sandbox
 * events, and guards. `hasPolicy: false` models a build whose sandbox-policy
 * service is absent, which must leave the host's own delegation in charge.
 */
function fakeContext({ defaultMode = 'workspace-write', leadMode, hasPolicy = true } = {}) {
  const tools = {}
  const activations = []
  const events = []
  const guards = []
  const sessions = new Map()
  const policy = hasPolicy === false ? undefined : {
    defaultMode,
    resolve({ session } = {}) {
      return { mode: leadMode ?? defaultMode, ...(session === undefined ? {} : { sessionId: session.id }) }
    },
    overrideOf() {
      return undefined
    }
  }
  const sessionFor = (id) => {
    if (!sessions.has(id)) {
      sessions.set(id, {
        id,
        append(type, data) {
          events.push({ id, type, data })
        }
      })
    }
    return sessions.get(id)
  }
  const ctx = {
    logger: { info() {}, warn() {} },
    tools: {
      register(definition) {
        tools[definition.name] = definition
        return () => { delete tools[definition.name] }
      },
      guard(guard) {
        guards.push(guard)
        return () => {}
      }
    },
    agents: {
      get(id) {
        return { session: sessionFor(id) }
      }
    },
    ...sandboxPolicySurface(policy),
    subagents: {
      async startActivation(spec) {
        activations.push(spec)
        return { childId: 'child-1', name: spec.name ?? 'agent-1' }
      }
    }
  }
  sealedSandboxPolicy(ctx)
  apply(ctx, { enabled: true, freshProvider: 'spawn', forkProvider: 'fork' })
  return { ctx, tools, activations, events, guards }
}

const agent = { id: 'lead-agent' }

/**
 * Fake context for the member lifecycle. It owns one project root, one
 * durable child list and a host archive set, so archive, restore and reset run
 * against the same surfaces the real workspace registry and subagent service
 * provide.
 */
function lifecycleContext(root) {
  const hooks = {}
  const tools = {}
  const activations = []
  const interrupts = []
  const archivedIds = []
  const children = []
  const lead = { id: 'lead-agent', session: { id: 'lead-agent', header: { cwd: root } } }
  let sequence = 0
  const sessions = new Map()
  const sessionFor = (id) => {
    if (!sessions.has(id)) {
      sessions.set(id, {
        id,
        append(type, data) {
          events.push({ id, type, data })
        }
      })
    }
    return sessions.get(id)
  }
  const events = []
  const ctx = {
    on(name, fn) { hooks[name] = fn },
    logger: { info() {}, warn() {} },
    tools: {
      register(definition) {
        tools[definition.name] = definition
        return () => { delete tools[definition.name] }
      }
    },
    agents: {
      get(id) {
        if (id === lead.id) return lead
        return { id, status: 'inactive', session: sessionFor(id) }
      }
    },
    ...serviceSurface({
      sandboxPolicy: {
        defaultMode: 'workspace-write',
        resolve() {
          return { mode: 'workspace-write' }
        },
        overrideOf() {
          return undefined
        }
      }
    }),
    subagents: {
      rootOf() {
        return { id: lead.id }
      },
      async listDescendants() {
        return children.slice()
      },
      interrupt(id) {
        interrupts.push(id)
      },
      async startActivation(spec) {
        sequence += 1
        activations.push(spec)
        const childId = `child-${sequence + 1}`
        children.push({ id: childId, path: spec.name, label: spec.label, mode: 'continuable' })
        return { childId, name: spec.name }
      }
    },
    workspaceRegistry: {
      archivedSessionIds: archivedIds,
      resolveByPath: async () => ({ path: root }),
      async archiveSession(id) {
        archivedIds.push(id)
      },
      async unarchiveSession(id) {
        const index = archivedIds.indexOf(id)
        if (index >= 0) archivedIds.splice(index, 1)
      }
    }
  }
  sealServices(ctx, ['sandboxPolicy', 'sessionQuery'])
  apply(ctx, { enabled: true, freshProvider: 'spawn', forkProvider: 'fork' })
  return { ctx, tools, activations, interrupts, archivedIds, children, lead, events, hooks }
}

function writeMember(root, row) {
  fs.mkdirSync(path.join(root, '.research', 'team'), { recursive: true })
  fs.appendFileSync(path.join(root, '.research', 'team', 'members.jsonl'), `${JSON.stringify(row)}\n`)
}

function memberRoot() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-member-'))
}

test('settings file supplies the route while the in-process store is empty', () => {
  writeSettingsFile(v2File())
  // The store was never filled by the host settings plugin in this process.
  assert.equal(modelForRole('advisor'), undefined)
  const table = readRouteTable()
  assert.equal(table.error, undefined)
  assert.equal(table.profile, 'GPT + Deepseek')
  assert.deepEqual(table.routes.advisor, ROUTES.advisor)
})

test('a modeled spawn resolves the file route and injects agentOptions', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  const tool = tools.spawn_teammate_with_model
  assert.ok(tool, 'spawn_teammate_with_model is registered')

  const result = await tool.execute(
    { name: 'advisor', description: 'Senior advisor', prompt: 'Review the design.' },
    { agent }
  )

  assert.equal(result.routeSource, 'file')
  assert.equal(result.role, 'advisor')
  assert.deepEqual(result.requestedModel, ROUTES.advisor)
  assert.equal(result.diagnostics, undefined)
  assert.equal(result.member.model, 'gpt-6-astra')
  assert.equal(activations.length, 1)
  assert.deepEqual(activations[0].agentOptions, ROUTES.advisor)
  assert.equal(activations[0].name, 'advisor-1')
  assert.equal(result.member.name, 'advisor-1')
  assert.equal('agentPreset' in activations[0], false)
  assert.equal(activations[0].prompt.length, 1)
  assert.equal(activations[0].prompt[0].type, 'text')
  assert.equal(activations[0].prompt[0].text, 'Review the design.')
})

test('a custom teammate name is refused', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  await assert.rejects(
    tools.spawn_teammate_with_model.execute(
      { name: 'zhang', role: 'advisor', description: 'Advisor under a custom name', prompt: 'Review the design.' },
      { agent }
    ),
    /the teammate's name must be the role it plays/
  )
  assert.equal(activations.length, 0)
})

test('a name outside the eight roles is refused', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  await assert.rejects(
    tools.spawn_teammate_with_model.execute(
      { name: 'Lead', description: 'Reserved name', prompt: 'Go.' },
      { agent }
    ),
    /limited to the eight standard roles/
  )
  assert.equal(activations.length, 0)
})

test('a spawn without the first task is refused before the host sees it', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  await assert.rejects(
    tools.spawn_teammate_with_model.execute(
      { name: 'writer', role: 'writer', description: 'Paper and figures' },
      { agent }
    ),
    /needs a first task/
  )
  assert.equal(activations.length, 0)
  await assert.rejects(
    tools.spawn_teammate_with_model.execute(
      { name: 'writer', role: 'writer', description: '   ', prompt: 'Write it.' },
      { agent }
    ),
    /needs a short description/
  )
  assert.equal(activations.length, 0)
})

test('a fork inherits the context instead of selecting the member preset', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  await tools.spawn_teammate_with_model.execute(
    { name: 'builder', description: 'Implement', prompt: 'Build it.', context: 'fork' },
    { agent }
  )
  assert.equal('agentPreset' in activations[0], false)
  assert.equal(activations[0].prompt[0].text, 'Build it.')
})

test('a teammate cannot spawn teammates of its own', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  const teammate = { id: 'child-1', session: { header: { origin: 'subagent', delegationDepth: 1 } } }
  await assert.rejects(
    tools.spawn_teammate_with_model.execute(
      { name: 'builder', description: 'Implement', prompt: 'Build it.' },
      { agent: teammate }
    ),
    /only the Lead can create teammates/
  )
  assert.equal(activations.length, 0)
})

test('an explicit model overrides the configured route', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  const result = await tools.spawn_teammate_with_model.execute(
    {
      name: 'advisor',
      description: 'Probe',
      prompt: 'Check the route.',
      model: { provider: 'deepseek', model: 'deepseek-v4.1-flash', reasoningEffort: 'medium' }
    },
    { agent }
  )
  assert.equal(result.routeSource, 'explicit')
  assert.deepEqual(result.requestedModel, { provider: 'deepseek', model: 'deepseek-v4.1-flash', reasoningEffort: 'medium' })
  assert.deepEqual(activations[0].agentOptions, result.requestedModel)
})

test('an unconfigured role inherits but says so in diagnostics', async () => {
  writeSettingsFile(v2File({ advisor: ROUTES.advisor }))
  const { tools, activations } = fakeContext()
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'builder', description: 'Implement', prompt: 'Build it.' },
    { agent }
  )
  assert.equal(result.requestedModel, undefined)
  assert.equal(result.role, 'builder')
  assert.equal(result.routeSource, undefined)
  assert.ok(Array.isArray(result.diagnostics))
  assert.match(result.diagnostics[0], /no route configured for role "builder"/)
  assert.match(result.diagnostics[0], /inherits the Lead route/)
  assert.equal(activations[0].agentOptions, undefined)
})

test('a role without a name allocates the first alias for that role', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  const result = await tools.spawn_teammate_with_model.execute(
    { role: 'runner', description: 'Run the pilot', prompt: 'Run it.' },
    { agent }
  )
  assert.equal(result.role, 'runner')
  assert.equal(activations[0].name, 'runner-1')
  assert.equal(result.member.name, 'runner-1')
  assert.equal(activations[0].prompt[0].text, 'Run it.')
})

test('a name that disagrees with the role is refused', async () => {
  writeSettingsFile(v2File())
  const { tools, activations } = fakeContext()
  await assert.rejects(
    tools.spawn_teammate_with_model.execute(
      { name: 'builder', role: 'runner', description: 'Mixed', prompt: 'Go.' },
      { agent }
    ),
    /the teammate's name must be the role it plays/
  )
  assert.equal(activations.length, 0)
})

test('a broken settings file is reported instead of silently inheriting', async () => {
  writeSettingsFile('{ not json')
  const { tools } = fakeContext()
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'advisor', description: 'Advise', prompt: 'Advise.' },
    { agent }
  )
  assert.equal(result.requestedModel, undefined)
  assert.match(result.diagnostics[0], /not valid JSON/)
})

test('a byte-order mark does not empty every route', () => {
  writeSettingsFile(v2File(), { bom: true })
  const table = readRouteTable()
  assert.equal(table.error, undefined)
  assert.deepEqual(table.routes.writer, ROUTES.writer)
})

test('a legacy { roles } file still resolves routes', () => {
  writeSettingsFile({ roles: { advisor: { provider: 'openai-codex', model: 'gpt-6-astra', reasoningEffort: 'max' } } })
  const table = readRouteTable()
  assert.equal(table.error, undefined)
  assert.deepEqual(table.routes.advisor, { provider: 'openai-codex', model: 'gpt-6-astra', reasoningEffort: 'max' })
})

test('route results use canonical English profile names and fall back to Profile N for a missing name', () => {
  writeSettingsFile({
    version: 2,
    activeProfileId: 'p-default',
    profiles: [
      { id: 'p-default', name: '默认配置', roles: { advisor: ROUTES.advisor } },
      { id: 'p-two', name: '配置 2', roles: { advisor: ROUTES.designer } }
    ]
  })
  let table = readRouteTable()
  assert.equal(table.error, undefined)
  assert.equal(table.profile, 'Default profile')
  assert.deepEqual(table.routes.advisor, ROUTES.advisor)

  writeSettingsFile({
    version: 2,
    activeProfileId: 'p-two',
    profiles: [
      { id: 'p-default', name: 'Default profile', roles: {} },
      { id: 'p-two', name: '配置 2', roles: { advisor: ROUTES.designer } }
    ]
  })
  table = readRouteTable()
  assert.equal(table.profile, 'Profile 2')
  assert.deepEqual(table.routes.advisor, ROUTES.designer)

  writeSettingsFile({
    version: 2,
    activeProfileId: 'p-empty',
    profiles: [{ id: 'p-empty', name: '', roles: { advisor: ROUTES.advisor } }]
  })
  table = readRouteTable()
  assert.equal(table.error, undefined)
  assert.equal(table.profile, 'Profile 1')
  assert.deepEqual(table.routes.advisor, ROUTES.advisor)
})

test('a missing settings file is a reported gap, not a throw', () => {
  const file = path.join(home, SETTINGS_FILE_NAME)
  if (fs.existsSync(file)) fs.rmSync(file)
  const table = readRouteTable()
  assert.equal(Object.keys(table.routes).length, 0)
  assert.match(table.error, /is missing/)
})

test('descriptive teammate names still match their role', () => {
  assert.equal(matchRoleName('advisor'), 'advisor')
  assert.equal(matchRoleName('ELHA-R advisor'), 'advisor')
  assert.equal(matchRoleName('advisor-hi'), 'advisor')
  assert.equal(matchRoleName('senior_reviewer'), 'reviewer')
  assert.equal(matchRoleName('data-audit'), 'data')
  assert.equal(matchRoleName('builder'), 'builder')
  assert.equal(matchRoleName('probe-med'), undefined)
  assert.equal(matchRoleName(''), undefined)
  assert.equal(matchRoleName(undefined), undefined)
})

test('research_team_routes reports the configured table', async () => {
  writeSettingsFile(v2File())
  const { tools } = fakeContext()
  const value = await tools.research_team_routes.execute({}, { agent })
  assert.equal(value.profile, 'GPT + Deepseek')
  assert.equal(value.activeProfileId, 'p-test')
  assert.deepEqual(value.routes.advisor, ROUTES.advisor)
  assert.equal(value.error, undefined)
  const rendered = tools.research_team_routes.output.render({}, value)
  assert.match(rendered[0].text, /advisor: openai-codex\/gpt-6-astra effort=high/)
})

test('the advisor spawns read-only and records the sandbox mode on the child session', async () => {
  writeSettingsFile(v2File())
  const { tools, events, guards } = fakeContext()
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'advisor', description: 'Senior advisor', prompt: 'Review the design.' },
    { agent }
  )

  assert.equal(result.sessionId, 'child-1')
  assert.equal(result.permission.mode, 'read-only')
  assert.equal(result.permission.applied, true)
  assert.deepEqual(events, [{ id: 'child-1', type: 'sandbox/mode', data: { mode: 'read-only' } }])

  assert.equal(guards.length, 1)
  const guard = guards[0]
  assert.match(guard({ agent: { session: { id: 'child-1' } }, name: 'write' }), /read-only/)
  assert.match(guard({ agent: { session: { id: 'child-1' } }, name: 'bash' }), /read-only/)
  assert.equal(guard({ agent: { session: { id: 'child-1' } }, name: 'read_file' }), undefined)
  assert.equal(guard({ agent: { session: { id: 'child-2' } }, name: 'write' }), undefined)
})

test('an explicit permission overrides the role default', async () => {
  writeSettingsFile(v2File())
  const { tools, events, guards } = fakeContext({ defaultMode: 'read-only' })
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'advisor', description: 'Probe', prompt: 'Edit the fixture.', permission: 'workspace-write' },
    { agent }
  )

  assert.equal(result.permission.mode, 'workspace-write')
  assert.deepEqual(events, [{ id: 'child-1', type: 'sandbox/mode', data: { mode: 'workspace-write' } }])
  assert.equal(guards[0]({ agent: { session: { id: 'child-1' } }, name: 'write' }), undefined)
})

test('a role at the deployment default needs no sandbox event', async () => {
  writeSettingsFile(v2File())
  const { tools, events } = fakeContext()
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'builder', description: 'Implement', prompt: 'Build it.' },
    { agent }
  )

  assert.equal(result.permission.mode, 'workspace-write')
  assert.equal(result.permission.already, true)
  assert.deepEqual(events, [])
})

test("a non-read-only role inherits the Lead's sandbox mode", async () => {
  writeSettingsFile(v2File())
  const { tools, events } = fakeContext({ defaultMode: 'workspace-write', leadMode: 'danger-full-access' })
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'builder', description: 'Implement', prompt: 'Build it.' },
    { agent }
  )

  assert.equal(result.permission.mode, 'danger-full-access')
  assert.deepEqual(events, [{ id: 'child-1', type: 'sandbox/mode', data: { mode: 'danger-full-access' } }])
})

test('an unreadable sandbox policy leaves the host mode alone instead of downgrading', async () => {
  writeSettingsFile(v2File())
  const { tools, events } = fakeContext({ defaultMode: 'workspace-write', hasPolicy: false })
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'builder', description: 'Implement', prompt: 'Build it.' },
    { agent }
  )

  assert.equal(result.permission.mode, undefined)
  assert.equal(result.permission.applied, false)
  assert.match(result.permission.reason, /could not be read/)
  assert.deepEqual(events, [])
  const rendered = tools.spawn_teammate_with_model.output.render({}, result)
  assert.match(rendered[0].text, /sandbox=inherited/)
})

test('the reviewer inherits the Lead sandbox mode and is not gated as read-only', async () => {
  writeSettingsFile(v2File())
  const { tools, events, guards } = fakeContext({ defaultMode: 'read-only', leadMode: 'workspace-write' })
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'reviewer', description: 'Review the design', prompt: 'Review the design.' },
    { agent }
  )

  assert.equal(result.permission.mode, 'workspace-write')
  assert.deepEqual(events, [{ id: 'child-1', type: 'sandbox/mode', data: { mode: 'workspace-write' } }])
  assert.equal(guards[0]({ agent: { session: { id: 'child-1' } }, name: 'bash' }), undefined)
  assert.equal(guards[0]({ agent: { session: { id: 'child-1' } }, name: 'write' }), undefined)
})

test('the advisor retains write protection when the membership ledger fails', async t => {
  writeSettingsFile(v2File())
  const {tools, guards, events} = fakeContext()
  const cwd = memberRoot()
  t.after(() => fs.rmSync(cwd, {recursive:true,force:true}))
  fs.writeFileSync(path.join(cwd,'.research'),'not a directory')
  await assert.rejects(tools.spawn_teammate_with_model.execute(
    {role:'advisor',description:'Review',prompt:'Review the plan.'},
    {agent:{...agent,session:{header:{cwd}}}}
  ), /ledger/)
  assert.ok(guards[0]({agent:{session:{id:'child-1'}},name:'write'}))
  assert.equal(events[0].data.mode,'read-only')
})

test('the advisor stays read-only even when the Lead has broader access', async () => {
  writeSettingsFile(v2File())
  const { tools, events } = fakeContext({ defaultMode: 'workspace-write', leadMode: 'danger-full-access' })
  const result = await tools.spawn_teammate_with_model.execute(
    { name: 'advisor', description: 'Senior advisor', prompt: 'Review the design.' },
    { agent }
  )

  assert.equal(result.permission.mode, 'read-only')
  assert.deepEqual(events, [{ id: 'child-1', type: 'sandbox/mode', data: { mode: 'read-only' } }])
})

test('archive stops a teammate, hides it from the panel and keeps its name reserved', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'implementation', mode: 'continuable' })

  const result = await env.tools.research_team_member.execute(
    { op: 'archive', member: 'builder', reason: 'hand the role to a fresh member', trigger: 'other' },
    { agent: env.lead }
  )
  assert.equal(result.op, 'archive')
  assert.equal(result.member.status, 'archived')
  assert.deepEqual(env.interrupts, ['child-1'])
  assert.deepEqual(env.archivedIds, ['child-1'])
  assert.deepEqual(result.archive, { applied: true, already: false })

  const tracked = readTeamMembers(root).get('child-1')
  assert.equal(tracked.archived, true)
  assert.equal(tracked.reason, 'hand the role to a fresh member')
  assert.equal(tracked.trigger, 'other')
  assert.equal(result.trigger, 'other')
  assert.ok(tracked.archivedAt)

  const roster = await teamRoster(env.ctx, 'lead-agent', [], root)
  assert.deepEqual(roster.map((row) => row.name), ['lead'])

  const listed = await env.tools.research_team_member.execute({ op: 'list' }, { agent: env.lead })
  assert.deepEqual(listed.active, [])
  assert.equal(listed.archived.length, 1)
  assert.equal(listed.archived[0].name, 'builder')
  assert.match(listed.archived[0].reason, /fresh member/)
  assert.equal(listed.archived[0].trigger, 'other')

  const rendered = env.tools.research_team_member.output.render({}, result)
  assert.match(rendered[0].text, /Archived teammate "builder"/)
  assert.match(rendered[0].text, /cannot be used again/)
  const listRendered = env.tools.research_team_member.output.render({}, listed)
  assert.match(listRendered[0].text, /archived \[other\] · hand the role to a fresh member/)

  // Archiving an already archived member without new details keeps the row it
  // was archived with: the ledger is last-row-wins, so a bare "already" row
  // must not erase its reason or trigger.
  const again = await env.tools.research_team_member.execute({ op: 'archive', member: 'builder', reason: '' }, { agent: env.lead })
  assert.deepEqual(again.archive, { applied: false, already: true })
  const kept = readTeamMembers(root).get('child-1')
  assert.equal(kept.reason, 'hand the role to a fresh member')
  assert.equal(kept.trigger, 'other')
})

test('restore revives an archived teammate with its earlier conversation', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'implementation', mode: 'continuable' })
  await env.tools.research_team_member.execute({ op: 'archive', member: 'builder' }, { agent: env.lead })

  const result = await env.tools.research_team_member.execute({ op: 'restore', member: 'child-1' }, { agent: env.lead })
  assert.equal(result.op, 'restore')
  assert.equal(result.member.status, 'inactive')
  assert.deepEqual(env.archivedIds, [])
  assert.equal(readTeamMembers(root).get('child-1').archived, undefined)

  const roster = await teamRoster(env.ctx, 'lead-agent', [], root)
  assert.deepEqual(roster.map((row) => row.name), ['lead', 'builder'])
  const rendered = env.tools.research_team_member.output.render({}, result)
  assert.match(rendered[0].text, /earlier conversation is intact/)
})

test('reset archives the old member and starts a fresh same-role alias with an empty context', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'old implementation', mode: 'continuable' })

  const first = await env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder', description: 'fresh implementation', prompt: 'Build the next slice.', reason: 'new context' },
    { agent: env.lead }
  )
  assert.equal(first.op, 'reset')
  assert.equal(first.started.name, 'builder-2')
  assert.equal(first.member.role, 'builder')
  assert.equal(first.member.name, 'builder-2')
  assert.equal(first.replaced.archived, true)
  assert.deepEqual(first.archive, { applied: true, already: false })
  assert.deepEqual(env.interrupts, ['child-1'])
  assert.deepEqual(env.archivedIds, ['child-1'])

  assert.equal(env.activations.length, 1)
  assert.equal(env.activations[0].name, 'builder-2')
  assert.equal(env.activations[0].provider, 'spawn', 'reset must start an empty context, not a fork')
  assert.equal(env.activations[0].prompt[0].text, 'Build the next slice.')
  assert.deepEqual(env.activations[0].agentOptions, ROUTES.builder)
  assert.equal(env.children.at(-1).path, 'builder-2')

  const tracked = readTeamMembers(root)
  assert.equal(tracked.get('child-1').archived, true)
  assert.equal(tracked.get('child-2').name, 'builder-2')
  assert.equal(tracked.get('child-2').role, 'builder')

  const roster = await teamRoster(env.ctx, 'lead-agent', [], root)
  assert.deepEqual(roster.map((row) => row.name), ['lead', 'builder'])
  assert.equal(roster[1].id, 'child-2')

  // A second reset of the alias moves to builder-3; the reserved old names are
  // still taken in the host catalog, so they are never offered again.
  const second = await env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder-2', description: 'third implementation', prompt: 'Continue.' },
    { agent: env.lead }
  )
  assert.equal(second.started.name, 'builder-3')
  assert.deepEqual(env.archivedIds, ['child-1', 'child-2'])
  const afterSecond = await teamRoster(env.ctx, 'lead-agent', [], root)
  assert.deepEqual(afterSecond.map((row) => row.name), ['lead', 'builder'])
})

test('a teammate re-created under a reserved alias is shown by its role', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'runner', role: 'runner' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'runner', label: 'old runner', mode: 'continuable' })

  await env.tools.research_team_member.execute(
    { op: 'archive', member: 'runner' },
    { agent: env.lead }
  )

  // The host still reserves the archived child's name, so the re-created
  // teammate receives runner-2 from the catalog.
  env.ctx.subagents.startActivation = async (spec) => {
    env.children.push({ id: 'child-2', path: 'runner-2', label: spec.label, mode: 'continuable' })
    return { childId: 'child-2', name: 'runner-2' }
  }
  const created = await env.tools.spawn_teammate_with_model.execute(
    { role: 'runner', description: 'fresh runner', prompt: 'Run the next experiment.' },
    { agent: env.lead }
  )
  assert.equal(created.member.name, 'runner-2')
  assert.equal(created.role, 'runner')

  const roster = await teamRoster(env.ctx, 'lead-agent', [], root)
  assert.deepEqual(roster.map((row) => row.name), ['lead', 'runner'])
  assert.equal(roster[1].id, 'child-2')

  const listed = await env.tools.research_team_member.execute({ op: 'list' }, { agent: env.lead })
  assert.deepEqual(listed.active.map((row) => row.name), ['runner-2'])
  assert.equal(listed.archived.length, 1)
})

function lifecycleMember(role = 'builder') {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: role, role })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: role, mode: 'continuable' })
  const call = (op, args = {}) => env.tools.research_team_member.execute({ op, member: role, ...args }, { agent: env.lead })
  const reset = () => call('reset', { description: 'next assignment', prompt: 'Take over.' })
  return { ...env, root, call, reset }
}

function waitingTeam() {
  const env = lifecycleMember()
  const sent = []
  const child = {status:'running'}
  env.lead.inbox = {nextTurn:[],nextStep:[]}
  env.lead.steer = msg => sent.push(msg)
  env.ctx.agents.get = id => id === env.lead.id ? env.lead : child
  const task = {id:'t-build',owner:'builder',title:'Implementation',status:'in_progress',next:'Run tests'}
  upsertItem(env.root, task)
  const checkpoint = () => env.call('checkpoint',{mode:'waiting',returns:[{item:task.id,member:'builder',event:'test result',next:'Inspect output',fallback:'reviewer'}]})
  const stop = (signal = new AbortController().signal) => env.hooks['agent/turn-stopping']({agent:env.lead,turn:1,signal})
  return {...env,task,child,sent,checkpoint,stop}
}

test('a live handoff permits yield; a lost source triggers one bounded check', async () => {
  const env = waitingTeam()
  const receipt = await env.checkpoint()
  assert.equal(isRemoteJsonValue(receipt), true, 'checkpoint output is lossless JSON')
  assert.equal('job' in receipt.returns[0], false)
  assert.equal(receipt.canYield,true)
  await env.stop()
  assert.equal(env.sent.length,0)
  env.child.status = 'idle'
  await env.stop()
  await env.stop()
  assert.equal(env.sent.length,1)
  assert.match(env.sent[0].content[0].text,/t-build.*builder.*reviewer/)
  assert.notEqual(env.sent[0].source.kind,'user')
  assert.equal((await env.checkpoint()).canYield,false)
})

test('pending returns, cancellation, pauses and changed work suppress recovery', async () => {
  for (const cause of ['pending','abort','pause','change','input','archived']) {
    const env = waitingTeam()
    await env.checkpoint()
    env.child.status = 'idle'
    if (cause === 'pending') env.lead.inbox.nextTurn.push({})
    if (cause === 'pause') await env.call('checkpoint',{mode:'paused',reason:'User requested pause'})
    if (cause === 'change') upsertItem(env.root,{...env.task,next:'Different step'})
    if (cause === 'input') env.hooks['agent/inbox/claimed']({agent:env.lead,message:{source:{kind:'user'}}})
    if (cause === 'archived') env.archivedIds.push('child-1')
    await env.stop(cause === 'abort' ? AbortSignal.abort() : undefined)
    assert.equal(env.sent.length,0,cause)
  }
})

test('a manifest or empty checkpoint is not a live return source', async () => {
  const env = waitingTeam()
  await assert.rejects(env.call('checkpoint',{mode:'waiting',returns:[]}),/return/i)
  const route = {item:env.task.id,member:'builder',event:'exit',next:'read log',fallback:'lead',job:'job-17'}
  await assert.rejects(env.call('checkpoint',{mode:'waiting',returns:[route]}),/Runner/)
  upsertItem(env.root,{...env.task,owner:'runner'})
  await assert.rejects(env.checkpoint(),/owner/)
})

test('completion supersedes a temporary blocker and cannot be weakened by another blocker', async () => {
  const env = waitingTeam()
  const mark = mode => env.call('checkpoint',{mode,reason:'Verified condition'})
  await mark('blocked')
  assert.equal((await mark('complete')).mode,'complete')
  assert.equal((await mark('blocked')).mode,'complete')
  await assert.rejects(env.checkpoint(),/complete/)
})

test('late settlements cannot reopen a paused loop', async () => {
  const env = waitingTeam()
  await env.call('checkpoint',{mode:'paused',reason:'User pause'})
  const claim = kind => env.hooks['agent/inbox/claimed']({agent:env.lead,message:{source:{kind}}})
  claim('subagent-settled')
  await assert.rejects(env.checkpoint(),/paused/)
  const {reminderFor} = await import('../plugin/reminder.js')
  assert.match(reminderFor(env.ctx,{agent:env.lead}),/Research paused/)
  claim('user')
  await assert.rejects(env.checkpoint(),/paused/)
  const resumed = await env.call('checkpoint',{mode:'waiting',resumeAuthorized:true,returns:[{item:'t-build',member:'builder',event:'result',next:'Inspect',fallback:'lead'}]})
  assert.equal(resumed.canYield,true)
})

test('runner job notifications are reported, not treated as host-verified live agents', async () => {
  const env = lifecycleMember('runner')
  upsertItem(env.root,{id:'t-run',owner:'runner',title:'Train',status:'in_progress'})
  const route = {item:'t-run',member:'runner',event:'exit',next:'check artifacts',fallback:'lead'}
  const check = input => env.call('checkpoint',{mode:'waiting',returns:[input]})
  assert.equal((await check(route)).canYield,false)
  const receipt = await check({...route,job:'job-17'})
  assert.equal(receipt.returns[0].source,'reported-job')
  assert.equal(receipt.receiver,'lead')
  assert.equal(receipt.canYield,null)
  assert.match(receipt.action,/verify/i)
})

test('member assessments survive list and panel reads, and account for live changes', async () => {
  const env = lifecycleMember()
  const result = await env.call('assess', { lostContext: true, handoff: 'Use config A.' })
  assert.equal(result.health.level, 'reset')
  assert.equal((await env.call('list')).active[0].health.level, 'reset')
  const {panelState} = await import('../plugin/index.js')
  const panel = await panelState(env.ctx,env.root,env.lead.id)
  assert.equal(panel.team[1].health,undefined)
  env.ctx.agents.get = () => ({status:'running'})
  await assert.rejects(env.reset(), /running/)
  assert.equal(env.activations.length,0)
})

test('reset and archive protect unsaved state; fresh member inherits the handoff', async () => {
  const env = lifecycleMember()
  await env.call('assess',{unsaved:true})
  await assert.rejects(env.reset(), /unsaved/)
  await assert.rejects(env.call('archive'), /unsaved/)
  await env.call('assess',{unsaved:false,lostContext:true,handoff:'Keep seed 42.'})
  await env.reset()
  assert.match(env.activations[0].prompt[0].text,/Keep seed 42/)
})

test('archive refusal never activates a replacement', async () => {
  const env = lifecycleMember()
  env.ctx.workspaceRegistry.archiveSession = async (_, options) => {
    assert.notEqual(options?.stopActivity, true)
    throw new Error('activity still present')
  }
  await assert.rejects(env.reset(), /activity still present/)
  assert.deepEqual(env.activations,[])
  assert.deepEqual(env.interrupts,[])
})

test('a runner cannot be replaced if training begins while the host archives', async () => {
  const env = lifecycleMember('runner')
  const archive = env.ctx.workspaceRegistry.archiveSession
  env.ctx.workspaceRegistry.archiveSession = async id => {
    await archive(id)
    const dir = path.join(env.root,'runs','new-run')
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,'manifest.json'), JSON.stringify({state:'running'}))
  }
  await assert.rejects(env.reset(), /running_runs/)
  assert.deepEqual(env.archivedIds,[])
  assert.deepEqual(env.activations,[])
})

test('an unrelated assessment cannot silently clear known unsaved work', async () => {
  const env = lifecycleMember()
  await env.call('assess',{unsaved:true})
  await assert.rejects(env.call('assess',{failures:2}),/unsaved/)
  await assert.rejects(env.reset(),/unsaved/)
  await env.call('assess',{unsaved:false,failures:2})
  assert.equal((await env.reset()).started.name,'builder-2')
})

test('overlapping resets cannot create two successors', async () => {
  const env = lifecycleMember()
  const attempts = await Promise.allSettled([env.reset(),env.reset()])
  assert.equal(attempts.filter(a=>a.status==='fulfilled').length,1)
  assert.equal(env.activations.length,1)
})

test('an ambiguous activation that created a child must not revive its predecessor', async () => {
  const env = lifecycleMember()
  const spawn = env.ctx.subagents.startActivation
  env.ctx.subagents.startActivation = async spec => {
    assert.deepEqual(env.archivedIds,['child-1'])
    await spawn(spec)
    throw new Error('lost acknowledgement')
  }
  await assert.rejects(env.reset(), /lost acknowledgement/)
  assert.deepEqual(env.archivedIds,['child-1'])
  assert.equal((await env.call('list')).active[0].name,'builder-2')
})

test('retirement cannot silently ignore an inline unsaved observation', async () => {
  const env = lifecycleMember()
  for (const op of ['reset','archive']) {
    await assert.rejects(env.call(op, {unsaved:true, description:'replace',prompt:'new work'}), /assess/)
  }
  assert.deepEqual(env.archivedIds,[])
  assert.equal(env.activations.length,0)
})

test('reassignment during archive invalidates even a pending task', async () => {
  const env = lifecycleMember()
  const item = {id:'t-next-job',owner:'builder',status:'todo',title:'Build'}
  upsertItem(env.root,item)
  const archive = env.ctx.workspaceRegistry.archiveSession
  env.ctx.workspaceRegistry.archiveSession = async id => {
    await archive(id)
    upsertItem(env.root,{...item,owner:'writer'})
  }
  await assert.rejects(env.call('reset',{item:item.id}),/work item changed/i)
  assert.deepEqual(env.archivedIds,[])
  assert.equal(env.activations.length,0)
})

test('a missing ledger entry cannot hide an uncertain replacement from restore or spawn guards', async () => {
  const env = lifecycleMember()
  const spawn = env.ctx.subagents.startActivation
  env.ctx.subagents.startActivation = async spec => { await spawn(spec); throw new Error('lost acknowledgement') }
  const append = fs.appendFileSync
  try {
    fs.appendFileSync = (file,...args) => {
      if (file === path.join(env.root,'.research','team','members.jsonl')) throw new Error('read only')
      return append(file,...args)
    }
    await assert.rejects(env.reset(), /ledger/)
  } finally { fs.appendFileSync = append }
  assert.deepEqual(env.archivedIds,['child-1'])
  await assert.rejects(env.call('restore'),/reconcile/)
  await assert.rejects(env.tools.spawn_teammate_with_model.execute({role:'builder',description:'next',prompt:'begin'},{agent:env.lead}),/reconcile/)
  assert.equal(env.activations.length,1)
})

test('a failed replacement leaves the old member in place', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'implementation', mode: 'continuable' })
  env.ctx.subagents.startActivation = async () => {
    throw new Error('capacity is full')
  }

  await assert.rejects(
    env.tools.research_team_member.execute(
      { op: 'reset', member: 'builder', description: 'replacement', prompt: 'Build it.' },
      { agent: env.lead }
    ),
    /capacity is full/
  )
  assert.deepEqual(env.interrupts, [])
  assert.deepEqual(env.archivedIds, [])
  assert.equal(readTeamMembers(root).get('child-1').archived, undefined)
})

test('only the Lead can change team membership and a missing archive API is reported', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'implementation', mode: 'continuable' })
  const teammate = { id: 'child-1', session: { header: { origin: 'subagent', delegationDepth: 1 } } }
  await assert.rejects(
    env.tools.research_team_member.execute({ op: 'list' }, { agent: teammate }),
    /only the Lead can change the team/
  )

  delete env.ctx.workspaceRegistry.archiveSession
  await assert.rejects(
    env.tools.research_team_member.execute({ op: 'archive', member: 'builder' }, { agent: env.lead }),
    /does not expose workspaceRegistry.archiveSession/
  )
})

test('an unrelated subagent under the Lead is not a team member', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-9', path: 'data-scout', label: 'temporary scout', mode: 'continuable' })
  await assert.rejects(
    env.tools.research_team_member.execute({ op: 'archive', member: 'data-scout' }, { agent: env.lead }),
    /not a Research Team member/
  )
  assert.deepEqual(env.archivedIds, [])
})

test('a new Lead in the same project starts each role at one despite foreign archives', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  const env = lifecycleContext(root)
  for (const role of ['designer','advisor','runner','reviewer','builder','data','researcher','writer']) {
    writeMember(root,{id:`old-${role}`,name:`${role}-2`,role,archived:true,leadId:'previous'})
    writeMember(root,{id:`legacy-${role}`,name:`${role}-5`,role,archived:true})
    const result = await env.tools.spawn_teammate_with_model.execute({role,description:'New work',prompt:'Start.'},{agent:env.lead})
    assert.equal(result.member.name,`${role}-1`)
    assert.equal(readTeamMembers(root).get(result.sessionId).leadId,env.lead.id)
  }
  const list = await env.tools.research_team_member.execute({op:'list'},{agent:env.lead})
  assert.equal(list.archived.length,0)
})

test('reset ignores unrelated active and archived aliases but retains local reservations', async () => {
  const env = lifecycleMember('runner')
  writeMember(env.root,{id:'foreign',name:'runner-9',role:'runner',leadId:'different'})
  writeMember(env.root,{id:'legacy',name:'runner-6',role:'runner',archived:true})
  assert.equal((await env.reset()).started.name,'runner-2')
  assert.equal(readTeamMembers(env.root).get('child-1').leadId,env.lead.id)
  env.children.splice(0,1)
  assert.deepEqual((await env.call('list')).archived.map(row=>row.name),['runner'])
})

test('the first teammate of a role takes alias -1 and the role admits one active member', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  const env = lifecycleContext(root)
  const first = await env.tools.spawn_teammate_with_model.execute(
    { role: 'builder', description: 'First implementation', prompt: 'Build it.' },
    { agent: env.lead }
  )
  assert.equal(first.member.name, 'builder-1')
  assert.equal(first.role, 'builder')
  assert.equal(env.activations[0].name, 'builder-1')
  const listed = await env.tools.research_team_member.execute({ op: 'list' }, { agent: env.lead })
  assert.deepEqual(listed.active.map((row) => [row.name, row.role]), [['builder-1', 'builder']])

  await assert.rejects(
    env.tools.spawn_teammate_with_model.execute(
      { role: 'builder', description: 'Another implementation', prompt: 'Build more.' },
      { agent: env.lead }
    ),
    /role "builder" already has an active member "builder-1"/
  )
  assert.equal(env.activations.length, 1)

  await env.tools.research_team_member.execute({ op: 'archive', member: 'builder-1' }, { agent: env.lead })
  const second = await env.tools.spawn_teammate_with_model.execute(
    { role: 'builder', description: 'Next implementation', prompt: 'Build the next slice.' },
    { agent: env.lead }
  )
  assert.equal(second.member.name, 'builder-2')
  assert.equal(env.activations[1].name, 'builder-2')
})

test('reset hands over a worklog item as the first task and records its trigger', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  upsertItem(root, {
    id: 't-train',
    title: 'Train the next baseline',
    owner: 'builder',
    status: 'in_progress',
    next: 'Implement the loader and start the smoke test',
    summary: 'The loader is half written',
    evidence: ['log.txt: 12/12 unit tests pass'],
    deliverables: [{ label: 'config', path: 'configs/base.yaml' }, { label: 'notes', url: 'https://example.test/notes' }],
    checklist: [{ text: 'write loader', done: true, note: 'committed' }, { text: 'run smoke', done: false }]
  })
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'old implementation', mode: 'continuable' })

  const first = await env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder', item: 't-train', trigger: 'phase-boundary', reason: 'next training phase' },
    { agent: env.lead }
  )
  assert.equal(first.started.name, 'builder-2')
  assert.equal(first.trigger, 'phase-boundary')
  assert.deepEqual(first.item, { id: 't-train', title: 'Train the next baseline' })
  const text = env.activations[0].prompt[0].text
  assert.match(text, /^Take over work item t-train: Train the next baseline/)
  assert.match(text, /status in_progress, kind gated, owner builder/)
  assert.match(text, /Next: Implement the loader and start the smoke test/)
  assert.match(text, /Summary: The loader is half written/)
  assert.match(text, /log\.txt: 12\/12 unit tests pass/)
  assert.match(text, /config: configs\/base\.yaml/)
  assert.match(text, /notes: https:\/\/example\.test\/notes/)
  assert.match(text, /\[x\] write loader \(committed\)/)
  assert.match(text, /\[ \] run smoke/)
  assert.doesNotMatch(text, /Lead's instruction:/)

  const tracked = readTeamMembers(root).get('child-1')
  assert.equal(tracked.archived, true)
  assert.equal(tracked.trigger, 'phase-boundary')
  assert.equal(tracked.reason, 'next training phase')
  const listed = await env.tools.research_team_member.execute({ op: 'list' }, { agent: env.lead })
  assert.equal(listed.archived[0].trigger, 'phase-boundary')
  const rendered = env.tools.research_team_member.output.render({}, listed)
  assert.match(rendered[0].text, /archived \[phase-boundary\] · next training phase/)

  const second = await env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder-2', item: 't-train', trigger: 'context-pressure', prompt: 'Keep the batch size at 8.' },
    { agent: env.lead }
  )
  assert.equal(second.started.name, 'builder-3')
  assert.equal(second.trigger, 'context-pressure')
  const appended = env.activations[1].prompt[0].text
  assert.match(appended, /^Take over work item t-train/)
  assert.match(appended, /Lead's instruction: Keep the batch size at 8\./)
})

test('a reset item must exist and belong to the role, and a refusal leaves the team unchanged', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  upsertItem(root, { id: 't-run', title: 'Run the sweep', owner: 'runner', status: 'todo', next: 'launch it' })
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'implementation', mode: 'continuable' })
  const call = (args) => env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder', ...args },
    { agent: env.lead }
  )
  await assert.rejects(call({ item: 't-missing', prompt: 'Build it.' }), /no work item "t-missing" exists/)
  await assert.rejects(call({ item: 't-run', prompt: 'Build it.' }), /owned by "runner", not "builder"/)
  await assert.rejects(call({}), /requires the first task prompt for the replacement, or an item to brief it from/)
  await assert.rejects(call({ prompt: 'Build it.', trigger: 'bored' }), /trigger must be one of/)
  assert.deepEqual(env.activations, [])
  assert.deepEqual(env.interrupts, [])
  assert.deepEqual(env.archivedIds, [])
  assert.equal(readTeamMembers(root).get('child-1').archived, undefined)
})

test('restore is refused while the role already has an active replacement', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder', label: 'old implementation', mode: 'continuable' })
  const reset = await env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder', description: 'replacement', prompt: 'Build the next slice.' },
    { agent: env.lead }
  )
  assert.equal(reset.started.name, 'builder-2')

  await assert.rejects(
    env.tools.research_team_member.execute({ op: 'restore', member: 'child-1' }, { agent: env.lead }),
    /cannot restore "builder": "builder-2" is already an active member of role "builder"/
  )
  assert.deepEqual(env.archivedIds, ['child-1'])
  let listed = await env.tools.research_team_member.execute({ op: 'list' }, { agent: env.lead })
  assert.deepEqual(listed.active.map((row) => row.name), ['builder-2'])
  assert.equal(listed.archived[0].archived, true)

  await env.tools.research_team_member.execute({ op: 'archive', member: 'builder-2' }, { agent: env.lead })
  const restored = await env.tools.research_team_member.execute({ op: 'restore', member: 'child-1' }, { agent: env.lead })
  assert.equal(restored.op, 'restore')
  assert.equal(restored.member.name, 'builder')
  listed = await env.tools.research_team_member.execute({ op: 'list' }, { agent: env.lead })
  assert.deepEqual(listed.active.map((row) => row.name), ['builder'])
  assert.deepEqual(listed.archived.map((row) => row.name), ['builder-2'])
})

test('reset refuses an archived member and never leaves two active members of a role', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  writeMember(root, { id: 'child-1', name: 'builder-1', role: 'builder' })
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-1', path: 'builder-1', label: 'old implementation', mode: 'continuable' })
  await env.tools.research_team_member.execute({ op: 'archive', member: 'builder-1' }, { agent: env.lead })

  await assert.rejects(
    env.tools.research_team_member.execute({ op: 'reset', member: 'builder-1', prompt: 'Build it.' }, { agent: env.lead }),
    /"builder-1" is already archived; use spawn_teammate_with_model to create the next builder member instead/
  )
  assert.equal(env.activations.length, 0)
  assert.deepEqual(env.archivedIds, ['child-1'])

  // A legacy roster can carry two active rows of one role. Resetting either
  // one must not add a third; the Lead archives the extra one first.
  const otherRoot = memberRoot()
  writeMember(otherRoot, { id: 'child-1', name: 'builder', role: 'builder' })
  writeMember(otherRoot, { id: 'child-2', name: 'builder-2', role: 'builder' })
  const dup = lifecycleContext(otherRoot)
  dup.children.push({ id: 'child-1', path: 'builder', label: 'legacy', mode: 'continuable' })
  dup.children.push({ id: 'child-2', path: 'builder-2', label: 'current', mode: 'continuable' })
  await assert.rejects(
    dup.tools.research_team_member.execute({ op: 'reset', member: 'builder', prompt: 'Build it.' }, { agent: dup.lead }),
    /cannot reset "builder": "builder-2" is already an active member of role "builder"/
  )
  assert.equal(dup.activations.length, 0)
  assert.deepEqual(dup.archivedIds, [])
})

test('a spawn counts every direct child name in the Lead catalog, not only team records', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  const env = lifecycleContext(root)
  env.children.push({ id: 'child-8', path: 'builder-1', label: 'direct child outside the team ledger', mode: 'continuable' })
  const result = await env.tools.spawn_teammate_with_model.execute(
    { role: 'builder', description: 'First team builder', prompt: 'Build it.' },
    { agent: env.lead }
  )
  assert.equal(result.member.name, 'builder-2')
  assert.equal(env.activations[0].name, 'builder-2')
})

test('a failed catalog read stops a spawn rather than guessing an alias', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  const env = lifecycleContext(root)
  await env.tools.spawn_teammate_with_model.execute(
    { role: 'builder', description: 'First implementation', prompt: 'Build it.' },
    { agent: env.lead }
  )
  env.ctx.subagents.listDescendants = async () => { throw new Error('catalog read timed out') }
  await assert.rejects(
    env.tools.spawn_teammate_with_model.execute(
      { role: 'runner', description: 'Runner', prompt: 'Run it.' },
      { agent: env.lead }
    ),
    /catalog read timed out/
  )
  assert.equal(env.activations.length, 1)
  assert.equal(readTeamMembers(root).size, 1)
})

test('a bare-named member known only from an old session team log still resets to the next alias', async () => {
  writeSettingsFile(v2File())
  const root = memberRoot()
  const env = lifecycleContext(root)
  env.lead.id = 'lead-old-session'
  env.children.push({ id: 'child-1', path: 'builder', label: 'old implementation', mode: 'continuable' })
  const originalGet = env.ctx.get
  env.ctx.get = (name, strict) => name === 'sessionQuery'
    ? {
        async observeSession() {
          return {
            events: [{
              type: 'team/member',
              data: { version: 2, member: { id: 'child-1', name: 'builder', description: 'old implementation', phase: 'active' } }
            }]
          }
        }
      }
    : originalGet(name, strict)

  const result = await env.tools.research_team_member.execute(
    { op: 'reset', member: 'builder', description: 'fresh implementation', prompt: 'Build the next slice.' },
    { agent: env.lead }
  )
  assert.equal(result.started.name, 'builder-2')
  assert.equal(env.activations[0].name, 'builder-2')
  const tracked = readTeamMembers(root)
  assert.equal(tracked.get('child-1').archived, true)
  assert.equal(tracked.get('child-2').name, 'builder-2')
})
