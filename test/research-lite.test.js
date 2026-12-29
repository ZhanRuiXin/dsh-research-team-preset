/**
 * Research Mode (preset id `research-lite`): one researcher, the same research
 * ledger and panel, no staffed roster, no Lead gate and no host Agent Teams.
 * Temporary subagents come from the generic delegation tools and do not own
 * work items.
 */

import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { Readable } from 'node:stream'

import {
  apply as applyTools,
  checkAllowedScope,
  panelState
} from '../plugin/index.js'
import {
  apply as applyPrompt,
  corePrompt,
  litePrompt,
  liteWorkerBrief,
  PERSONA_PREFIX_SECTION,
  ROLE_SECTION
} from '../plugin/prompt.js'
import {
  isLeadRoot,
  isLiteRoot,
  setLeadPresetReader
} from '../plugin/lead-gate.js'
import {
  readWorklogSettings,
  upsertItem,
  writePlan,
  writeWorklogSettings
} from '../plugin/worklog.js'
import {
  apply as applyReminder,
  buildReminder
} from '../plugin/reminder.js'

function tempDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

function fakeContext(tools, options = {}) {
  const routes = []
  const handlers = new Map()
  const ctx = {
    systemPrompt: {
      section() { return () => {} },
      context() { return () => {} },
      getSectionOrder() { return 10 },
      getContextOrder() { return 240 }
    },
    tools: {
      register(definition) { tools.push(definition); return () => {} },
      restrict() { return () => {} },
      guard() { return () => {} }
    },
    workspaceRegistry: { resolveByPath: async () => undefined, resolve: async () => undefined },
    agents: options.agents ?? { get: () => undefined },
    webServer: { register(route) { routes.push(route); return () => {} } },
    subagents: options.subagents,
    sandboxPolicy: options.sandboxPolicy,
    effect(run) {
      try {
        const dispose = run()
        return typeof dispose === 'function' ? dispose : () => {}
      } catch {
        return () => {}
      }
    },
    get(name) { return options.get ? options.get(name) : undefined },
    inject(names, register) {
      if (options.inject) return options.inject(names, register)
      register({
        systemPrompt: { context: () => () => {} },
        ...(options.injectScope ?? {})
      })
      return () => {}
    },
    on(event, fn) { handlers.set(event, fn); return () => {} }
  }
  ctx.routes = routes
  ctx.handlers = handlers
  return ctx
}

function toolsByName(bucket) {
  return new Map(bucket.map((definition) => [definition.name, definition]))
}

function mainExec(cwd, id = 'lite-main') {
  return {
    agent: {
      id,
      session: { id, header: { cwd, origin: 'startup', agentPreset: 'research-lite' } }
    }
  }
}

function workerExec(cwd, id = 'lite-child') {
  return {
    agent: {
      id,
      session: {
        id,
        header: { cwd, origin: 'subagent', agentPreset: 'research-lite', delegationDepth: 1, parentSession: 'lite-main' }
      }
    }
  }
}

test('cordis.patch.yml declares Research Mode before the team with English preset metadata and drops the staffed rows', () => {
  const patch = fs.readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  const liteStart = patch.indexOf('- id: preset-research-lite')
  const teamStart = patch.indexOf('- id: preset-research-team')
  const end = patch.indexOf('# Top-level host row', liteStart)
  assert.ok(liteStart > 0 && teamStart > liteStart && end > teamStart, 'Research Mode is declared before the team preset')
  const lite = patch.slice(liteStart, teamStart)
  const team = patch.slice(teamStart, end)
  const liteConfig = lite.slice(0, lite.indexOf('plugins:'))
  const teamConfig = team.slice(0, team.indexOf('plugins:'))
  assert.match(lite, /@deepseek-ai\/dsh-agent-preset/)
  assert.match(lite, /id: research-lite\b/)
  assert.match(liteConfig, /name: Research Mode\n/)
  assert.match(teamConfig, /name: Research Team Mode\n/)
  const liteOrder = Number(liteConfig.match(/order: (\d+)/)?.[1])
  const teamOrder = Number(teamConfig.match(/order: (\d+)/)?.[1])
  assert.ok(Number.isInteger(liteOrder) && Number.isInteger(teamOrder) && liteOrder < teamOrder, `Research Mode order ${liteOrder} must precede team order ${teamOrder}`)
  const liteDescription = liteConfig.match(/description: (.+)/)?.[1] ?? ''
  const teamDescription = teamConfig.match(/description: (.+)/)?.[1] ?? ''
  assert.equal(liteDescription, 'End-to-end research projects covering literature review, data acquisition, evaluation of designs and claims, implementation, experiments, verification and paper output. Suited to independent work with traceable evidence and unified acceptance of results.')
  assert.match(teamDescription, /^End-to-end research projects covering literature review, data acquisition, advisor evaluation of designs and claims/)
  assert.doesNotMatch(liteDescription, /\b(?:team|member|advisor|collaboration|Lead)\b/i)
  assert.doesNotMatch(`${liteDescription}\n${teamDescription}`, /[\u3400-\u9fff]/, 'preset metadata is published unlocalized by DSH, so it must not hard-code Chinese')
  assert.match(lite, /id: research-lite-prompt[\s\S]*?mode: lite/)
  assert.match(lite, /id: research-lite-project-tool[\s\S]*?mode: lite/)
  assert.match(lite, /id: research-lite-reminder[\s\S]*?mode: lite/)
  assert.match(lite, /id: tool-subagent\b/)
  assert.match(lite, /id: tool-subagent-fork\b/)
  assert.match(lite, /id: tool-subagent-control\b/)
  assert.equal(/^\s*-\s*id:\s*tool-agent-team\b/m.test(lite), false, 'research-lite mounts no agent-team tool row')
  assert.equal(lite.includes('@deepseek-ai/dsh-tool-agent-team'), false)
  assert.equal(/^\s*-\s*id:\s*research-modeled-teammates\b/m.test(lite), false)
  assert.equal(/^\s*-\s*id:\s*research-team-roles\b/m.test(lite), false)
  assert.equal(lite.includes('spawn_teammate_with_model'), false)
  assert.equal(lite.includes('research_team_member'), false)
  assert.match(team, /research-team-roles/)
  assert.match(team, /research-modeled-teammates/)
  assert.match(team, /tool-agent-team/)
  for (const [label, preset] of [['Research Mode', lite], ['Research Team Mode', team]]) {
    assert.match(preset, /- id: progress-updates\s*\n\s+name: '@deepseek-ai\/dsh-progress-updates'/, `${label} mounts the official progress-updates prompt`)
    assert.match(preset, /- id: tool-cua\s*\n\s+name: '@deepseek-ai\/dsh-tool-cua'\s*\n\s+config:\s*\n\s+exposedTool: cua/, `${label} exposes native Computer Use as tools.cua in PTC`)
    assert.doesNotMatch(preset, /exposedTool:\s*cua_run_code/, `${label} does not use the legacy cua_run_code binding`)
    assert.match(preset, /- id: tool-cordis\s*\n\s+name: '@deepseek-ai\/dsh-tool-cordis'/, `${label} mounts runtime inspection like Agent Mode`)
    assert.match(preset, /- id: tool-document\s*\n\s+name: '@deepseek-ai\/dsh-tool-document'/, `${label} mounts Office document tools like Agent Mode`)
    assert.match(preset, /- id: tool-subagent\b[\s\S]*?provider: spawn[\s\S]*?modelSelection: true\s*\n\s+modelDiscovery: true/, `${label} enables subagent model discovery`)
    assert.match(preset, /- id: skill-filesystem\b[\s\S]*?customSkillDirs:[\s\S]*?@deepseek-ai\/dsh-agent-preset\/package\.json/, `${label} adds the built-in DSH skills directory`)
    assert.match(preset, /- id: tool-plugin-manager\s*\n\s+name: '@deepseek-ai\/dsh-plugin-manager\/tools'\s*\n\s+disabled: true/, `${label} keeps plugin-management tools off`)
  }
})

test('panel locale descriptions name the published presets and drop the old lightweight label', () => {
  const zh = JSON.parse(fs.readFileSync(new URL('../panel/locale/zh.json', import.meta.url), 'utf8'))
  const en = JSON.parse(fs.readFileSync(new URL('../panel/locale/en.json', import.meta.url), 'utf8'))
  assert.match(zh.meta.description, /同时服务「Research Mode」与「Research Team Mode」/)
  assert.match(en.meta.description, /for both the Research Mode and Research Team Mode presets/)
  assert.doesNotMatch(`${zh.meta.description}\n${en.meta.description}`, /科研模式|科研团队模式|科研轻量|Research Lite|轻量模式/i)
})

test('the lite manual is a compact single-researcher brief with a short worker brief', () => {
  const text = litePrompt()
  assert.ok(text.length >= 12000 && text.length <= 18000, `lite.md is ${text.length} chars; expected 12000..18000`)
  assert.match(text, /^You are running in Research Mode as the single researcher/)
  for (const required of [
    /research_worklog/,
    /owner: "self"/,
    /kind: "gated"/,
    /research_experiment/,
    /research_scope_check/,
    /temporary subagent/i,
    /fresh-context subagent/,
    /never invent citations/i,
    /single-model target, exclude ensembles/,
    /budgetSource/,
    /check_start/,
    /check_stop/,
    /## Deliverables and architecture cards/
  ]) {
    assert.match(text, required)
  }
  assert.doesNotMatch(text, /Research Team Mode|Research Lite|Team Lead|\bLead\b|teammate|\badvisor\b|spawn_teammate_with_model|research_team_member|research_team_routes|team_task_|research-role-|staffed roster/i)
  assert.doesNotMatch(text, /venue|submission|publishable|CCF|camera-ready|prestigious/i)
  assert.doesNotMatch(text, /[\p{Script=Han}，。；：？！、【】（）]/u)
  assert.ok(corePrompt().startsWith('You are running in Research Team Mode'))

  const worker = liteWorkerBrief()
  assert.ok(worker.length > 200 && worker.length < 3000)
  assert.match(worker, /^You are a temporary subagent started by the main agent of a Research Mode session\./)
  assert.doesNotMatch(worker, /Research Lite Mode/)
  assert.match(worker, /not the main researcher/i)
  assert.match(worker, /do not accept gates/i)
  assert.match(worker, /do not create subagents/i)
  assert.match(worker, /Never invent results, citations/i)
  assert.doesNotMatch(worker, /[\p{Script=Han}，。；：？！、【】（）]/u)
})

test('the lite prompt gives the manual to the root and the brief to temporary workers', () => {
  const sections = []
  const ctx = {
    effect(fn) { fn() },
    systemPrompt: {
      getSectionOrder(name) {
        if (name === 'DEPLOYMENT_PERSONA_PREFIX') return 10
        return 11
      },
      section(definition) { sections.push(definition); return () => {} }
    }
  }
  applyPrompt(ctx, { mode: 'lite' })
  const prefix = sections.find((section) => section.name === PERSONA_PREFIX_SECTION)
  assert.ok(prefix, 'lite still provides the deployment persona prefix')
  assert.equal(prefix.order, 10)
  assert.equal(typeof prefix.text, 'function')
  assert.equal(prefix.text({ agent: { session: { header: { origin: 'startup', agentPreset: 'research-lite' } } } }), litePrompt())
  assert.equal(prefix.text({ agent: { session: { header: { origin: 'subagent' } } } }), liteWorkerBrief())
  assert.equal(prefix.text({ agent: { session: { header: { origin: 'startup', delegationDepth: 2 } } } }), liteWorkerBrief())
  assert.equal(prefix.text({}), litePrompt())
  assert.equal(sections.some((section) => section.name === ROLE_SECTION), false, 'lite registers no role-persona section')
  assert.equal(sections.find((section) => section.name === 'deployment:persona-suffix')?.text, '')
})

test('isLiteRoot recognizes only a research-lite main root, including a live preset', () => {
  const root = { id: 'r1', session: { header: { origin: 'startup', agentPreset: 'research-lite' } } }
  const child = { id: 'c1', session: { header: { origin: 'subagent', agentPreset: 'research-lite' } } }
  const team = { id: 't1', session: { header: { origin: 'startup', agentPreset: 'research-team' } } }
  assert.equal(isLiteRoot(root), true)
  assert.equal(isLeadRoot(root), false)
  assert.equal(isLiteRoot(child), false)
  assert.equal(isLeadRoot(child), false)
  assert.equal(isLiteRoot(team), false)
  assert.equal(isLeadRoot(team), true)

  const live = { id: 's1', livePreset: 'research-lite', session: { header: { origin: 'startup', agentPreset: 'research-team' } } }
  setLeadPresetReader((agent) => agent.livePreset)
  try {
    assert.equal(isLiteRoot(live), true)
    assert.equal(isLeadRoot(live), false)
    live.livePreset = 'research-team'
    assert.equal(isLiteRoot(live), false)
    assert.equal(isLeadRoot(live), true)
  } finally {
    setLeadPresetReader(undefined)
  }
})

test('the lite preset opens no Lead hooks and never enables host Agent Teams', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-gate-')
  const teams = {
    calls: [],
    isEnabled() { return false },
    async setEnabled(agent, value) { this.calls.push({ id: agent.id, value }) }
  }
  let restricted = 0
  let restrictedDisposed = 0
  const tools = []
  const handlers = new Map()
  const agent = {
    id: 'lite-1',
    session: { id: 'lite-1', header: { cwd, origin: 'startup', agentPreset: 'research-lite' }, append() {} }
  }
  const ctx = fakeContext(tools, {
    agents: { get: (id) => (id === 'lite-1' ? agent : undefined) },
    get: (name) => (name === 'agentTeams' ? teams : undefined)
  })
  ctx.on = (event, fn) => { handlers.set(event, fn); return () => {} }
  ctx.tools.restrict = () => { restricted += 1; return () => { restrictedDisposed += 1 } }
  ctx.tools.guard = () => { restricted += 1; return () => { restrictedDisposed += 1 } }
  applyTools(ctx, { mode: 'lite' })
  assert.equal(handlers.has('agent/created'), false, 'lite installs no agent/created handler')
  assert.equal(handlers.has('agent-preset/selected'), false, 'lite installs no preset-selection handler')
  const project = toolsByName(tools).get('research_project')
  assert.ok(project, 'research_project is registered in lite')
  const workspace = { id: 'ws-1', title: 'Lite fixture', defaultEnvironmentId: 'env-1' }
  ctx.workspaceRegistry = {
    async resolveByPath() { return workspace },
    environments: { mainDirectory: (id) => (id === 'env-1' ? cwd : undefined) }
  }
  const result = await project.execute({}, { agent })
  assert.equal(result.error, undefined)
  assert.equal(result.id, 'ws-1')
  assert.deepEqual(teams.calls, [])
  assert.equal(restricted, 0)
  assert.equal(restrictedDisposed, 0)
  const reminder = toolsByName(tools).get('research_reminder_schedule')
  assert.equal(reminder, undefined, 'lite does not register the modeled teammate tools')
})

test('lite tool descriptions and schemas are free of staffed-team wording and enforce owner=self', () => {
  const tools = []
  const ctx = fakeContext(tools)
  applyTools(ctx, { mode: 'lite' })
  const map = toolsByName(tools)
  assert.deepEqual([...map.keys()].sort(), [
    'research_architecture',
    'research_decision',
    'research_design',
    'research_evidence',
    'research_experiment',
    'research_migrate',
    'research_project',
    'research_scope_check',
    'research_state',
    'research_worklog',
    'research_workspace_init'
  ])
  const forbidden = /\b(Lead|teammates?|advisors?|designers?|builders?|runners?|writers?|reviewers?)\b|spawn_teammate_with_model|research_team_member|research_team_routes|team_task_|research-role-/i
  for (const tool of tools) {
    const description = `${tool.description}\n${JSON.stringify(tool.parameters)}`
    assert.doesNotMatch(description, forbidden, `${tool.name} exposes staffed-team wording`)
    assert.doesNotMatch(description, /[\p{Script=Han}，。；：？！、【】（）]/u, `${tool.name} description contains CJK`)
  }
  const scope = map.get('research_scope_check')
  assert.ok(scope.parameters.properties.allow)
  assert.equal(scope.parameters.properties.role, undefined)
  assert.deepEqual(scope.parameters.required, ['allow'])
  assert.match(scope.description, /explicit allowed project-relative path prefixes/)
  const worklog = map.get('research_worklog')
  assert.deepEqual(worklog.parameters.properties.blockedMode.enum, ['human'])
  assert.match(worklog.parameters.properties.owner.description, /main agent is the sole owner/)
  assert.match(worklog.description, /claim it as owner=self/)
  assert.match(worklog.description, /Decision mode is fixed to human/)
  const experiment = map.get('research_experiment')
  assert.match(experiment.description, /main agent records them/)
  assert.match(experiment.description, /Call check_start before launching/)
  assert.match(experiment.parameters.properties.op.description, /main agent only/)
  assert.match(map.get('research_architecture').description, /You own every architecture card/)
  assert.match(map.get('research_state').description, /^Read the whole project state/)
})

test('team mode keeps its staffed schemas and descriptions', () => {
  const tools = []
  applyTools(fakeContext(tools))
  const map = toolsByName(tools)
  const worklog = map.get('research_worklog')
  assert.deepEqual(worklog.parameters.properties.blockedMode.enum, ['human', 'advisor'])
  assert.match(worklog.parameters.properties.owner.description, /eight standard teammate roles/)
  assert.match(map.get('research_experiment').description, /Lead patches them/)
  assert.match(map.get('research_state').description, /^Read the whole team state/)
  const scope = map.get('research_scope_check')
  assert.equal(scope.parameters.properties.allow, undefined)
  assert.ok(scope.parameters.properties.role)
})

test('lite checkAllowedScope uses allowed prefixes and ignores internal state', () => {
  const ok = checkAllowedScope(['src/', 'tests'], ['src/a.js', 'tests/a.js', '.research/worklog/plan.json'])
  assert.equal(ok.ok, true)
  assert.equal(ok.scope, 'allow')
  assert.deepEqual(ok.allow, ['src', 'tests'])
  assert.deepEqual(ok.allowed, ['src/a.js', 'tests/a.js'])
  assert.deepEqual(ok.violations, [])
  const bad = checkAllowedScope(['src/'], ['src2/a.js', 'docs/report.md', '.research/evidence.jsonl'])
  assert.equal(bad.ok, false)
  assert.deepEqual(bad.allowed, [])
  assert.deepEqual(bad.violations, ['src2/a.js', 'docs/report.md'])
  assert.match(checkAllowedScope(['../etc'], []).error, /project-relative/)
  assert.match(checkAllowedScope(['/abs'], []).error, /project-relative/)
  assert.match(checkAllowedScope('src', []).error, /array/)
})

test('research_scope_check in lite checks allow prefixes and renders a neutral failure', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-scope-')
  const tools = []
  applyTools(fakeContext(tools), { mode: 'lite' })
  const scope = toolsByName(tools).get('research_scope_check')
  const value = await scope.execute(
    { allow: ['src/'], paths: ['src/a.js', '.research/worklog/plan.json', 'docs/report.md'] },
    mainExec(cwd)
  )
  assert.equal(value.ok, false)
  assert.equal(value.scope, 'allow')
  assert.deepEqual(value.allowed, ['src/a.js'])
  assert.deepEqual(value.violations, ['docs/report.md'])
  const rendered = scope.output.render({}, value)[0].text
  assert.match(rendered, /Scope check against allowed paths: FAIL \(2 changed files\)/)
  assert.match(rendered, /Allowed paths: src/)
  assert.match(rendered, /outside allowed paths: docs\/report.md/)
  const missing = await scope.execute({ paths: ['src/a.js'] }, mainExec(cwd))
  assert.match(missing.error, /array/)
})

test('lite worklog: owner self, claim, gate and user-only acceptance', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-worklog-')
  const tools = []
  applyTools(fakeContext(tools), { mode: 'lite' })
  const worklog = toolsByName(tools).get('research_worklog')
  const main = mainExec(cwd)
  const child = workerExec(cwd)

  const blockedWorker = await worklog.execute({ op: 'update', id: 'child-item', title: 'Mine?', kind: 'gated', owner: 'self', status: 'todo' }, child)
  assert.match(blockedWorker.error, /Temporary subagents do not write the worklog/i)
  const childRead = await worklog.execute({ op: 'list' }, child)
  assert.equal(childRead.error, undefined)

  const created = await worklog.execute({ op: 'update', id: 'report', title: 'Draft report', kind: 'gated', owner: 'self', status: 'todo', next: 'write' }, main)
  assert.equal(created.error, undefined)
  assert.equal(created.item.owner, 'self')
  assert.equal(created.item.status, 'todo')
  const autoOwner = await worklog.execute({ op: 'update', id: 'auto', title: 'Auto-owned deliverable', kind: 'gated', status: 'todo' }, main)
  assert.equal(autoOwner.item.owner, 'self')

  const wrongOwner = await worklog.execute({ op: 'update', id: 'report', title: 'Draft report', kind: 'gated', owner: 'builder', status: 'todo' }, main)
  assert.match(wrongOwner.error, /owner "self"/)
  const notClaimed = await worklog.execute({ op: 'update', id: 'report', title: 'Draft report', kind: 'gated', status: 'in_progress' }, main)
  assert.match(notClaimed.error, /only by op=claim/)

  const other = upsertItem(cwd, { id: 'legacy-owned', title: 'Legacy owned', kind: 'gated', owner: 'builder', status: 'todo' })
  assert.equal(other.error, undefined)
  const stolen = await worklog.execute({ op: 'claim', id: 'legacy-owned', owner: 'self' }, main)
  assert.match(stolen.error, /owned by builder/)
  const spoof = await worklog.execute({ op: 'claim', id: 'legacy-owned', owner: 'builder' }, main)
  assert.match(spoof.error, /may claim only owner=self/)

  const claimed = await worklog.execute({ op: 'claim', id: 'report' }, main)
  assert.equal(claimed.error, undefined)
  assert.equal(claimed.item.status, 'in_progress')
  assert.equal(claimed.item.owner, 'self')
  const gated = await worklog.execute({ op: 'gate', id: 'report', evidence: ['docs/report.md'], summary: 'Draft ready', next: 'user acceptance' }, main)
  assert.equal(gated.error, undefined)
  assert.equal(gated.item.status, 'in_review')

  const selfDone = await worklog.execute({ op: 'update', id: 'report', status: 'done', by: 'user' }, main)
  assert.match(selfDone.error, /user/)
  const flipKind = await worklog.execute({ op: 'update', id: 'report', kind: 'internal', status: 'done', by: 'user' }, main)
  assert.match(flipKind.error, /cannot be converted|cannot close/)
  const forcedGated = await worklog.execute({ op: 'update', id: 'report', kind: 'gated', status: 'done', by: 'user' }, main)
  assert.match(forcedGated.error, /only when the user accepts/)
})

test('lite worklog fixes decision mode to human even when an old project stored advisor', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-mode-')
  const tools = []
  applyTools(fakeContext(tools), { mode: 'lite' })
  const worklog = toolsByName(tools).get('research_worklog')
  const main = mainExec(cwd)
  const created = await worklog.execute({ op: 'update', id: 'waiting', title: 'Waiting work', kind: 'gated', owner: 'self', status: 'todo' }, main)
  assert.equal(created.error, undefined)
  writeWorklogSettings(cwd, { blockedMode: 'advisor' })
  const status = await worklog.execute({ op: 'decision-mode' }, main)
  assert.equal(status.mode, 'human')
  assert.match(status.message, /fixed to human/i)
  const rejected = await worklog.execute({ op: 'decision-mode', blockedMode: 'advisor' }, main)
  assert.match(rejected.error, /fixed to human/i)
  const blocked = await worklog.execute({ op: 'update', id: 'waiting', status: 'blocked', blocked: 'needs a user-owned resource' }, main)
  assert.equal(blocked.error, undefined)
  assert.equal(blocked.item.status, 'blocked')
  assert.equal(blocked.item.blocked, 'needs a user-owned resource')
  const human = await worklog.execute({ op: 'decision-mode', blockedMode: 'human' }, main)
  assert.equal(human.mode, 'human')
  assert.equal(readWorklogSettings(cwd).blockedMode, 'human')
})

test('lite experiments: the main agent records policy but still awaits approval; self-attributed cancel', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-exp-')
  const tools = []
  applyTools(fakeContext(tools), { mode: 'lite' })
  const experiment = toolsByName(tools).get('research_experiment')
  const main = mainExec(cwd)
  const child = workerExec(cwd)

  const denied = await experiment.execute({ op: 'policy', resource: 'gpu:0' }, child)
  assert.match(denied.error, /Only the main agent of this Research Mode session/)
  const policy = await experiment.execute({ op: 'policy', resource: 'gpu:0' }, main)
  assert.equal(policy.error, undefined)
  assert.equal(policy.policy.revision, 1)

  const registered = await experiment.execute({ op: 'register', run: 'r1', resource: 'gpu:0' }, main)
  assert.equal(registered.error, undefined)
  assert.equal(registered.state, 'awaiting_approval', 'lite keeps the project approval gate')
  const summary = await experiment.execute({ op: 'list' }, main)
  assert.equal(summary.policy.resource, 'gpu:0')
  assert.equal(summary.runs.find((run) => run.name === 'r1').state, 'awaiting_approval')

  const canceled = await experiment.execute({ op: 'cancel', run: 'r1', reason: 'replaced by a better design' }, main)
  assert.equal(canceled.error, undefined)
  assert.equal(canceled.state, 'canceled')
  const manifest = await experiment.execute({ op: 'get', run: 'r1' }, main)
  assert.equal(manifest.canceledBy, 'self')
  assert.equal(manifest.approval.state, 'revoked')

  const queued = await experiment.execute({ op: 'register', run: 'r2', resource: 'gpu:0' }, main)
  assert.equal(queued.error, undefined)
  const childCancel = await experiment.execute({ op: 'cancel', run: 'r2', reason: 'child tried' }, child)
  assert.match(childCancel.error, /Temporary subagents do not withdraw runs/)
  const childReject = await experiment.execute({ op: 'reject', run: 'r2' }, child)
  assert.match(childReject.error, /Temporary subagents do not change panel approval state/)
  assert.equal((await experiment.execute({ op: 'get', run: 'r2' }, main)).state, 'awaiting_approval')
})

test('lite panel state carries mode lite and an empty team, and hides the advisor switch', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-panel-')
  const tools = []
  const agents = new Map([
    ['lite-1', { id: 'lite-1', session: { id: 'lite-1', header: { cwd, origin: 'startup', agentPreset: 'research-lite' } } }],
    ['team-1', { id: 'team-1', session: { id: 'team-1', header: { cwd, origin: 'startup', agentPreset: 'research-team' } } }]
  ])
  const ctx = fakeContext(tools, { agents: { get: (id) => agents.get(id) } })
  applyTools(ctx, { mode: 'lite' })
  const post = async (payload) => {
    const handler = ctx.routes.find((route) => route.handler).handler
    const req = Readable.from([JSON.stringify(payload)])
    req.method = 'POST'
    const result = {}
    await handler(req, {
      writeHead(code) { result.code = code },
      end(body) { result.body = JSON.parse(body) }
    })
    return result
  }

  const lite = await panelState(ctx, cwd, 'lite-1')
  assert.equal(lite.mode, 'lite')
  assert.deepEqual(lite.team, [])
  const team = await panelState(ctx, cwd, 'team-1')
  assert.equal(team.mode, 'team')

  const refused = await post({ op: 'decision-mode', mode: 'advisor', sessionId: 'lite-1' })
  assert.equal(refused.code, 400)
  assert.equal(refused.body.ok, false)
  assert.equal(refused.body.code, 'panel.decision-mode')
  assert.match(refused.body.error, /keeps decision mode human/i)
  assert.equal(readWorklogSettings(cwd).blockedMode, 'human')

  const human = await post({ op: 'decision-mode', mode: 'human', sessionId: 'lite-1' })
  assert.equal(human.code, 200)
  assert.equal(human.body.ok, true)
  assert.equal(human.body.mode, 'lite')

  const teamAdvisor = await post({ op: 'decision-mode', mode: 'advisor', sessionId: 'team-1' })
  assert.equal(teamAdvisor.code, 200)
  assert.equal(teamAdvisor.body.ok, true)
  assert.equal(readWorklogSettings(cwd).blockedMode, 'advisor')
})

test('lite reminder omits the roster and advisor wording while team reminder keeps both', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-remind-')
  writePlan(cwd, { objective: 'Lite objective', milestone: 'Pilot', next: 'Run the pilot' })
  upsertItem(cwd, { id: 'report', title: 'Draft report', kind: 'gated', owner: 'self', status: 'todo', next: 'write' })
  upsertItem(cwd, { id: 'orphan', title: 'Orphan check', kind: 'gated', owner: '', status: 'todo' })
  upsertItem(cwd, { id: 'wait', title: 'Wait for user', kind: 'gated', owner: 'self', status: 'blocked', blocked: 'needs user approval' })
  const teamDir = path.join(cwd, '.research', 'team')
  fs.mkdirSync(teamDir, { recursive: true })
  fs.writeFileSync(path.join(teamDir, 'members.jsonl'), JSON.stringify({
    id: 'child-1', name: 'builder-1', role: 'builder', leadId: 'lite-main', archived: false
  }) + '\n')
  writeWorklogSettings(cwd, { blockedMode: 'advisor' })

  const lite = buildReminder(cwd, undefined, undefined, undefined, 'lite-main', { mode: 'lite' })
  assert.match(lite, /^\[Research ledger reminder\]/)
  assert.match(lite, /Open work items \(3\):/)
  assert.match(lite, /- report Draft report \(todo, self\)/)
  assert.match(lite, /Unassigned open items \(1\): orphan \(todo, unowned\)\. Claim each one as owner=self/)
  assert.match(lite, /Decision mode: human\. Record what a blocked item is waiting for/)
  assert.doesNotMatch(lite, /Active teammates|Member advice|builder-1|Lead-owned|Lead response|specialist|Decision mode: advisor|Existing blocked items/i)

  const team = buildReminder(cwd, undefined, undefined, undefined, 'lite-main')
  assert.match(team, /Active teammates \(1\): builder-1 \(builder; no open item\)/)
  assert.match(team, /Unassigned or Unowned|Unowned or Lead-owned open items \(1\): orphan/)
  assert.match(team, /Decision mode: advisor/)
  assert.match(team, /Existing blocked items \(1\): wait/)
})

test('lite reminder alerts use neutral Research update wording and the lite ledger text', async (t) => {
  const cwd = tempDir(t, 'rtp-lite-alert-')
  writePlan(cwd, { objective: 'Lite objective', next: 'check' })
  upsertItem(cwd, { id: 'step', title: 'Check', kind: 'gated', owner: 'self', status: 'todo' })
  const handlers = new Map()
  let captured
  const ctx = {
    get(name) {
      if (name === 'workspaceRegistry') return { archivedSessionIds: [] }
      return undefined
    },
    on(event, fn) { handlers.set(event, fn); return () => {} },
    inject(names, register) {
      register({
        systemPrompt: {
          context(definition) { captured = definition; return () => {} }
        }
      })
      return () => {}
    }
  }
  applyReminder(ctx, { mode: 'lite' })
  assert.ok(captured, 'lite reminder registers its system-prompt context')
  const session = {
    id: 'lite-alert-session',
    header: { origin: 'startup', agentPreset: 'research-lite', cwd }
  }
  handlers.get('session/event')(session, {
    type: 'user/message',
    data: { source: { kind: 'user' } },
    time: Date.now() - 310000
  })
  const text = captured.text({ session })
  assert.match(text, /Research update: 5 min without a visible update\./)
  assert.match(text, /\[Research ledger reminder\]/)
  assert.doesNotMatch(text, /Lead response/)
})
