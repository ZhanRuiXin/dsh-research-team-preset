/**
 * Optional modeled-teammate submodule (toggleable).
 *
 * The host Agent Teams tool `spawn_teammate` creates a child through
 * `ctx.subagents.startActivation` with no per-child `agentOptions`; a child
 * started that way inherits the Lead's provider, model and reasoning effort.
 *
 * This module adds `spawn_teammate_with_model` and, only for the duration of
 * that tool's team spawn, injects `request.agentOptions` into
 * `subagents.startActivation`. AsyncLocalStorage scopes the override to the
 * calling Lead's spawn, so other team/subagent activations pass through
 * unchanged. The official agent-team package is not modified.
 *
 * Route lookup reads the settings file itself (`plugin/settings-file.js`) and
 * only falls back to the in-process store the host settings plugin fills. The
 * store alone used to be the single source, so any boot where it was still
 * empty made every teammate silently inherit the Lead route.
 *
 * This is an internal-service wrapper and deliberately opt-in
 * (`config.enabled === true`). If a DSH upgrade changes the activation shape,
 * the tool reports a clear error and the rest of the preset keeps working.
 */

import { AsyncLocalStorage } from 'node:async_hooks'
import { isDeepStrictEqual } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import { ROLE_NAMES, matchRoleName, modelForRole } from './settings-store.js'
import { ROLES } from './roles.js'
import { rememberRole } from './role-context.js'

/** The eight roles a teammate may play; the root agent is the Lead. */
const TEAMMATE_ROLES = ROLES.filter((role) => role !== 'lead')
import { ensureTeamMode, legacyTeamMembers, readTeamMembers } from './index.js'
import { readRouteTable } from './settings-file.js'
import { workspaceDirectory, workspaceOfSession } from './workspace-path.js'
import { readItem } from './worklog.js'
import { createHealthReader, memberHealth, recordAssessment } from './member-health.js'
import { readPolicy } from './policy.js'
import { checkpointFields, continuity } from './continuity.js'

export const name = 'research-modeled-teammates'

export const inject = ['tools', 'subagents', 'agents', 'workspaceRegistry']

const modeledSpawn = new AsyncLocalStorage()
const patches = new WeakMap()

const changes = new Set()
async function withRoleChange(agent, role, change) {
  const key = JSON.stringify([agent.id, role])
  if (changes.has(key)) throw new Error(`Membership change already in progress for ${role}; refresh the roster before retrying.`)
  changes.add(key)
  try { return await change() } finally { changes.delete(key) }
}

const observations = {
  relation: { type: 'string', enum: ['same', 'related', 'new'] },
  ...Object.fromEntries(['phaseEnded','contextPressure','lostContext','independent','unsaved'].map(key => [key, { type: 'boolean' }])),
  compactions: { type: 'integer', minimum: 0, description: 'Verified context compressions. Omit if unknown.' },
  failures: { type: 'integer', minimum: 0, description: 'Consecutive repeats of the same mistake, not negative research results.' },
  violations: { type: 'integer', minimum: 0, description: 'Repeated breaches after correction.' },
  lastOutput: { type: 'string', description: 'Last verifiable result or artifact.' },
  handoff: { type: 'string', description: 'Saved state, unresolved risks, evidence, live handles and next action. Never include secrets.' }
}

function requireSafeHandoff(target, item) {
  if (!target.root) throw new Error('Cannot check the handoff without the project directory.')
  const health = memberHealth(target.root, target, item ? {item} : {})
  if (health.level === 'hold') throw new Error(`Cannot retire ${target.name}: ${health.reasons.join(', ')}. Preserve state, finish live work and reassess.`)
  return health
}

/**
 * Normalize a requested teammate name to the host rule: 1-32 lower-case
 * letters, digits or hyphens, starting with a letter, never the reserved
 * `lead`. Returns undefined when nothing valid remains, so the host can
 * allocate `agent-N` instead of rejecting the spawn.
 */
function teammateSlug(value) {
  if (typeof value !== 'string') return undefined
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^[^a-z]+/, '')
    .slice(0, 32)
    .replace(/-+$/, '')
  if (slug.length === 0 || slug === 'lead') return undefined
  return slug
}

/**
 * Resolve the project root that owns the team ledger. The workspace registry
 * wins over the raw cwd so a teammate spawned from a subdirectory still lands
 * in the one `.research/team/members.jsonl` the panel reads.
 */
async function projectRootOf(ctx, agent) {
  const cwd = agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') return undefined
  let root = cwd
  try {
    const workspace = await workspaceOfSession(ctx, agent?.session?.id ?? agent?.id, cwd)
    const directory = workspaceDirectory(ctx, workspace)
    if (directory !== undefined) root = directory
  } catch {}
  return root
}

/**
 * Append one ledger row. `members.jsonl` is append-only by design; the panel
 * reads the last row it sees for an id, so an `archived` row retires a member
 * without deleting its earlier record.
 */
function appendMemberRow(root, row) {
  if (typeof root !== 'string' || root === '') return false
  try {
    const dir = path.join(root, '.research', 'team')
    fs.mkdirSync(dir, { recursive: true })
    fs.appendFileSync(path.join(dir, 'members.jsonl'), JSON.stringify(row) + '\n')
    return true
  } catch {
    return false
  }
}

/**
 * Record a teammate the preset started, so the panel can tell its own team
 * apart from subagents other plugins create under the same Lead.
 */
async function rememberTeammate(ctx, agent, sessionId, name, role) {
  if (typeof sessionId !== 'string' || sessionId === '') return
  const root = await projectRootOf(ctx, agent)
  if (root === undefined) return
  const stored = appendMemberRow(root, {
    id: sessionId,
    leadId: agent.id,
    name: typeof name === 'string' ? name : '',
    at: new Date().toISOString(),
    ...(typeof role === 'string' && role !== '' && role !== 'member' ? { role } : {})
  })
  if (!stored) throw new Error(`Activation reported for ${name} but the team ledger write failed. Inspect the host catalog and reconcile before retrying.`)
}

/**
 * The host's durable archive state for one session. `undefined` means this
 * build does not expose the archive set, so the preset ledger is authoritative.
 */
function hostArchiveState(ctx, sessionId) {
  try {
    const ids = ctx.workspaceRegistry?.archivedSessionIds
    if (Array.isArray(ids) === false) return undefined
    return ids.includes(sessionId)
  } catch {
    return undefined
  }
}

/** Whether the host's durable archive set holds this session. */
function hostArchived(ctx, sessionId) {
  return hostArchiveState(ctx, sessionId) === true
}

/**
 * The alias a new teammate of `role` takes. DSH reserves a child name for the
 * life of its creator's session and records no removal, so a name cannot be
 * reused even after the member is archived. The first active round of a role
 * is `<role>-1`, the next `<role>-2`, and so on. A legacy member created under
 * the bare role name counts as round 1, so its replacement is `<role>-2`.
 * `used` holds every name the host already reserves in the Lead's catalog.
 */
function nextRoleAlias(role, used) {
  const base = String(role).slice(0, 28)
  const taken = used instanceof Set ? used : new Set()
  let round = 0
  for (const name of taken) {
    if (typeof name !== 'string') continue
    if (name === role) {
      round = Math.max(round, 1)
      continue
    }
    if (name.startsWith(`${role}-`) === false) continue
    const digits = name.slice(role.length + 1)
    if (/^[0-9]+$/.test(digits) === false) continue
    round = Math.max(round, Number(digits))
  }
  for (let n = round + 1; n < 1000; n += 1) {
    const candidate = `${base}-${n}`
    if (taken.has(candidate) === false) return candidate
  }
  throw new Error(`no free teammate alias remains for role "${role}"`)
}

// The project ledger spans multiple Leads. For older unscoped rows, only an
// exact child identity in this Lead's catalog or historical log proves ownership.
function recordsForLead(root, leadId, entries, legacy) {
  if (!root) return new Map()
  const children = new Set(entries.filter(entry => entry?.id && !entry.path?.includes('/')).map(entry => entry.id))
  return new Map([...readTeamMembers(root)].filter(([id, row]) => row.leadId
    ? row.leadId === leadId
    : children.has(id) || legacy?.has(id)))
}

/** Names a Lead already holds in its subagent catalog or in the team ledger. */
function usedAliases(entries, records) {
  const used = new Set()
  for (const entry of Array.isArray(entries) ? entries : []) {
    if (entry === null || typeof entry !== 'object') continue
    if (typeof entry.path === 'string' && entry.path !== '' && entry.path.includes('/') === false) used.add(entry.path)
  }
  if (records !== undefined && records !== null) {
    const values = records instanceof Map ? records.values() : Array.isArray(records) ? records : []
    for (const record of values) {
      if (record !== null && typeof record === 'object' && typeof record.name === 'string' && record.name !== '') used.add(record.name)
    }
  }
  return used
}

const RESET_TRIGGERS = Object.freeze(['phase-boundary', 'context-pressure', 'session-recovery', 'other'])

/** One-line classification recorded with an archive or reset, when supplied. */
function resetTriggerOf(value) {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string' || RESET_TRIGGERS.includes(value) === false) {
    throw new Error(`trigger must be one of ${RESET_TRIGGERS.join(', ')}`)
  }
  return value
}

/**
 * The first task handed to a replacement started from a worklog item. The
 * item record, not the old conversation, is the handoff: title, next step,
 * evidence and deliverables travel in the prompt. `instruction` is the
 * Lead's own constraints and may be empty.
 */
function handoffPrompt(item, role, instruction) {
  const lines = [`Take over work item ${item.id}: ${item.title}`]
  const facts = [`status ${item.status}`, `kind ${item.kind}`]
  if (item.owner !== '') facts.push(`owner ${item.owner}`)
  lines.push(`- ${facts.join(', ')}`)
  if (item.next !== '') lines.push(`- Next: ${item.next}`)
  if (item.summary !== '') lines.push(`- Summary: ${item.summary}`)
  if (item.blocked !== '') lines.push(`- Blocked: ${item.blocked}`)
  if (item.base !== '' || item.head !== '') lines.push(`- Range: ${item.base || '?'}..${item.head || '?'}`)
  const evidence = item.evidence.slice(0, 12)
  if (evidence.length > 0) {
    lines.push('- Evidence:')
    for (const entry of evidence) lines.push(`  - ${entry}`)
    if (item.evidence.length > evidence.length) lines.push(`  - +${item.evidence.length - evidence.length} more in the worklog`)
  }
  const deliverables = item.deliverables.slice(0, 12)
  if (deliverables.length > 0) {
    lines.push('- Deliverables:')
    for (const entry of deliverables) {
      const target = entry.path !== '' ? entry.path : entry.url
      lines.push(`  - ${entry.label !== '' ? `${entry.label}: ` : ''}${target}`)
    }
  }
  const checklist = item.checklist.slice(0, 12)
  if (checklist.length > 0) {
    lines.push('- Checklist:')
    for (const entry of checklist) lines.push(`  - [${entry.done ? 'x' : ' '}] ${entry.text}${entry.note !== '' ? ` (${entry.note})` : ''}`)
  }
  lines.push('')
  lines.push(`A fresh member of role "${role}" takes over this item with no earlier conversation. Read the item and the files it names in the project worklog, claim it with your role if it is still todo, then continue from its next step.`)
  if (instruction !== '') {
    lines.push('')
    lines.push(`Lead's instruction: ${instruction}`)
  }
  return lines.join('\n')
}


/**
 * Roles whose teammate session runs read-only unless the Lead asks otherwise.
 * The advisor is the only one: it reasons about the project but never executes
 * anything, so read-only costs it no capability. The reviewer does run the
 * acceptance commands, so it inherits the Lead mode like every other member and
 * its empty write envelope, not the sandbox, is what keeps a review from
 * changing the artifact.
 */
const READ_ONLY_ROLES = new Set(['advisor'])

/** Tools that can change project files; consulted only when the sandbox override is missing. */
const FILE_WRITE_TOOLS = new Set([
  'write', 'edit', 'ops_write_file', 'ops_edit_file', 'ops_replace', 'ops_copy', 'ops_move', 'ops_remove',
  'bash', 'ops_bash', 'pwsh', 'terminal_send', 'research_workspace_init'
])

/** Every sandbox mode the host accepts. */
function isMode(value) {
  return value === 'read-only' || value === 'workspace-write' || value === 'danger-full-access'
}

/**
 * Resolve the permission a spawn should enforce. An explicit request wins, the
 * advisor is always read-only, and every other role inherits the Lead. When
 * that inherited mode cannot be read, the result is undefined: the spawn then
 * records no mode at all, so the child keeps whatever the host's own delegation
 * decided. Defaulting to `workspace-write` here would quietly take access away
 * from a Lead that is running with more.
 */
function permissionFor(role, requested, inherited) {
  if (isMode(requested)) return requested
  if (role !== undefined && READ_ONLY_ROLES.has(role)) return 'read-only'
  return isMode(inherited) ? inherited : undefined
}

/**
 * The sandbox-policy service. It is deliberately not in this plugin's `inject`
 * list: the team must keep working on a build that has no sandbox policy. An
 * un-injected service cannot be read as `ctx.sandboxPolicy` — Cordis treats a
 * bare property access on a service the fiber did not inject as an error, so
 * the read would throw on every call and the `catch` in the callers below
 * would turn it into "unknown mode", which used to mean a silent downgrade to
 * `workspace-write`. `ctx.get` reads the store without that requirement.
 */
function sandboxPolicyOf(ctx) {
  try {
    if (ctx === null || ctx === undefined || typeof ctx.get !== 'function') return undefined
    const service = ctx.get('sandboxPolicy', false)
    if (service === null || service === undefined) return undefined
    const kind = typeof service
    return kind === 'object' || kind === 'function' ? service : undefined
  } catch {
    return undefined
  }
}

/**
 * The Lead's effective sandbox mode. A teammate that is not one of the
 * read-only roles inherits this, so a Lead running with full access is not
 * silently represented by a teammate that can only write the workspace.
 * Returns undefined when the mode genuinely cannot be read; the caller then
 * reports that instead of pretending the deployment default applies.
 */
function leadModeOf(ctx, agent) {
  try {
    const policy = sandboxPolicyOf(ctx)
    if (policy === undefined) return undefined
    const session = agent === null || agent === undefined ? undefined : agent.session
    const resolved = typeof policy.resolve === 'function' ? policy.resolve({ session }) : undefined
    if (isMode(resolved)) return resolved
    const mode = resolved !== null && typeof resolved === 'object' ? resolved.mode : undefined
    return isMode(mode) ? mode : undefined
  } catch {
    return undefined
  }
}

function defaultModeOf(ctx) {
  try {
    const mode = sandboxPolicyOf(ctx)?.defaultMode
    return typeof mode === 'string' ? mode : undefined
  } catch {
    return undefined
  }
}

function overrideModeOf(ctx, session) {
  try {
    const policy = sandboxPolicyOf(ctx)
    const mode = typeof policy?.overrideOf === 'function' ? policy.overrideOf(session) : undefined
    return typeof mode === 'string' ? mode : undefined
  } catch {
    return undefined
  }
}

/**
 * Record a sandbox mode on one child session. The session log is the store —
 * `sandbox/mode` is the documented write path — so the mode survives a restart
 * and applies to every confined call the child makes afterwards. The child may
 * still be provisioning when the spawn returns, so resolve it with a bounded
 * poll instead of assuming it is already registered.
 */
async function applySandboxMode(ctx, sessionId, mode, signal) {
  if (typeof sessionId !== 'string' || sessionId === '') {
    return { applied: false, mode, reason: 'the spawn result carried no child session id' }
  }
  let get
  try {
    get = ctx.agents?.get
  } catch {
    get = undefined
  }
  if (typeof get !== 'function') return { applied: false, mode, reason: 'the agents service is unavailable' }
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (signal !== undefined && signal.aborted === true) return { applied: false, mode, reason: 'the spawn was aborted' }
    let child
    try {
      child = get.call(ctx.agents, sessionId)
    } catch {
      child = undefined
    }
    const session = child === null || child === undefined ? undefined : child.session
    if (session !== undefined && typeof session.append === 'function') {
      try {
        if (overrideModeOf(ctx, session) === mode) return { applied: true, mode, already: true }
        session.append('sandbox/mode', { mode })
        return { applied: true, mode }
      } catch (error) {
        return { applied: false, mode, reason: messageFrom(error) }
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  return { applied: false, mode, reason: `child session ${sessionId} was not resolvable in time` }
}

/**
 * Apply the requested permission to a freshly spawned child. The deployment
 * default needs no event; any other mode is recorded on the child's session.
 * When that record cannot be written for a read-only teammate, the tools guard
 * still refuses its file-writing tools, so the envelope holds either way.
 */
async function applyPermission(ctx, sessionId, mode, signal, readOnlySessions) {
  if (mode === undefined) {
    return {
      applied: false,
      reason: 'the Lead sandbox mode could not be read, so the teammate keeps the mode the host assigned it'
    }
  }
  if (mode === 'read-only' && typeof sessionId === 'string') readOnlySessions.add(sessionId)
  const resolved = defaultModeOf(ctx)
  if (resolved !== undefined && resolved === mode) return { mode, applied: true, already: true }
  const result = await applySandboxMode(ctx, sessionId, mode, signal)
  if (mode === 'read-only' && result.applied === false) return { ...result, enforcedBy: 'tool-guard' }
  return result
}

function messageFrom(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Wrap one subagent service's startActivation. The wrapper reads the
 * AsyncLocalStorage store and injects agentOptions only into the
 * `delivery: "parent"` activation whose parent is the calling Lead.
 */
function patchStartActivation(service) {
  if (service === undefined || typeof service.startActivation !== 'function') {
    throw new Error('subagents.startActivation is not available')
  }
  const existing = patches.get(service)
  if (existing !== undefined) return existing

  const original = service.startActivation
  const wrapped = function (spec) {
    const store = modeledSpawn.getStore()
    if (store !== undefined && spec !== null && typeof spec === 'object' && spec.delivery === 'parent') {
      const nested = spec.request !== null && typeof spec.request === 'object' ? spec.request : undefined
      const parent = nested === undefined ? spec.parent : nested.parent
      const sameParent = parent === store.caller ||
        (parent !== undefined && store.caller !== undefined && parent.id !== undefined && parent.id === store.caller.id)
      if (sameParent) {
        const holder = nested === undefined ? spec : nested
        const merged = {
          ...(holder.agentOptions === undefined ? {} : holder.agentOptions),
          ...store.agentOptions
        }
        const next = nested === undefined
          ? { ...spec, agentOptions: merged }
          : { ...spec, request: { ...nested, agentOptions: merged } }
        return original.call(this, next)
      }
    }
    return original.apply(this, arguments)
  }

  const hadOwn = Object.prototype.hasOwnProperty.call(service, 'startActivation')

  // Cordis wraps every Service instance in a traceable proxy (the Service
  // constructor stamps a tracker symbol), and reading a function property
  // returns a fresh shadow-method proxy every time. An identity check such as
  // `service.startActivation === wrapped` therefore can never pass. Assign
  // through the proxy (its `set` forwards onto the real instance) and verify
  // the own data descriptor instead, which is stable.
  const install = (holder) => {
    try {
      holder.startActivation = wrapped
    } catch {
      return false
    }
    const descriptor = Object.getOwnPropertyDescriptor(holder, 'startActivation')
    return descriptor !== undefined && descriptor.value === wrapped
  }

  let target = service
  if (!install(service)) {
    const proto = Object.getPrototypeOf(service)
    const protoMethod = proto === null ? undefined : proto.startActivation
    if (typeof protoMethod !== 'function') {
      throw new Error('subagents.startActivation is not writable')
    }
    if (!install(proto)) {
      throw new Error('subagents.startActivation patch did not take effect (the service method may be shadowed or non-writable)')
    }
    target = proto
  }

  const restore = () => {
    if (patches.get(service) !== restore) return
    patches.delete(service)
    if (target === service) {
      if (hadOwn) service.startActivation = original
      else delete service.startActivation
    } else if (Object.getOwnPropertyDescriptor(target, 'startActivation')?.value === wrapped) {
      target.startActivation = original
    }
  }
  patches.set(service, restore)
  return restore
}

function readModel(args) {
  const model = args === null || args === undefined ? undefined : args.model
  if (model === null || typeof model !== 'object' || Array.isArray(model)) {
    throw new Error('model must be an object: { provider, model, reasoningEffort? }')
  }
  const provider = typeof model.provider === 'string' ? model.provider.trim() : ''
  const id = typeof model.model === 'string' ? model.model.trim() : ''
  if (provider === '' || id === '') {
    throw new Error('model.provider and model.model are required')
  }
  const out = { provider, model: id }
  if (model.reasoningEffort !== undefined) {
    if (typeof model.reasoningEffort !== 'string' || model.reasoningEffort.trim() === '') {
      throw new Error('model.reasoningEffort must be a non-empty string when provided')
    }
    out.reasoningEffort = model.reasoningEffort.trim()
  }
  return out
}

/** Drop the bookkeeping `role` field before a route becomes spawn options. */
function spawnOptions(route) {
  const options = { provider: route.provider, model: route.model }
  if (route.reasoningEffort !== undefined) options.reasoningEffort = route.reasoningEffort
  return options
}

/**
 * Resolve the configured route for a teammate name: the in-process store
 * first (it is current after a settings-page save), then the settings file
 * itself. A name that matches no standard role, or a role with no configured
 * provider/model, yields no route plus a diagnostic that the spawn result
 * carries, so an inheritance is never silent.
 */
function resolveConfiguredRoute(name) {
  const role = matchRoleName(name)
  if (role === undefined) {
    return {
      role: undefined,
      diagnostics: [
        `"${name}" is not one of the standard roles (${ROLE_NAMES.join(', ')}), so it inherits the Lead route.`
      ]
    }
  }
  const fromStore = modelForRole(role)
  if (fromStore !== undefined) {
    return { role, route: spawnOptions(fromStore), source: 'store' }
  }
  const table = readRouteTable()
  const route = table.routes[role]
  if (route !== undefined) {
    return { role, route: spawnOptions(route), source: 'file' }
  }
  const profile = table.profile === undefined ? 'the active profile' : `profile "${table.profile}"`
  const reason = table.error === undefined
    ? `no route configured for role "${role}" in ${profile}`
    : table.error
  return {
    role,
    diagnostics: [
      `${reason}; the teammate inherits the Lead route. Configure the role in Plugins → Research Team settings, or pass model.`
    ]
  }
}

function describeRequested(requested) {
  if (requested === undefined) return 'requested=inherit (Lead route)'
  const effort = requested.reasoningEffort === undefined ? '' : ` effort=${requested.reasoningEffort}`
  return `requested=${requested.provider}/${requested.model}${effort}`
}

function render(value) {
  const member = value === null || value === undefined ? undefined : value.member
  if (member === null || member === undefined || typeof member !== 'object') {
    return [{ type: 'text', text: 'Teammate creation returned no child session row.' }]
  }
  const head = [`Created teammate "${String(member.name)}"`]
  if (member.status !== undefined) head.push(`status=${String(member.status)}`)
  if (member.model !== undefined) head.push(`model=${String(member.model)}`)
  const parts = [head.join(' '), describeRequested(value.requestedModel)]
  if (typeof value.role === 'string') parts.push(`role=${value.role}`)
  if (typeof value.routeSource === 'string' && value.routeSource !== 'explicit') {
    parts.push(`route-source=${value.routeSource}`)
  }
  const permission = value.permission
  if (permission !== null && typeof permission === 'object') {
    if (typeof permission.mode === 'string') parts.push(`sandbox=${permission.mode}`)
    else parts.push('sandbox=inherited (the Lead mode could not be read)')
    if (typeof permission.reason === 'string') parts.push(`note: ${permission.reason}`)
  }
  if (value.warning !== undefined) parts.push(`WARNING: ${String(value.warning)}`)
  if (Array.isArray(value.diagnostics) && value.diagnostics.length > 0) {
    for (const note of value.diagnostics) parts.push(`note: ${String(note)}`)
  }
  return [{ type: 'text', text: parts.join('\n') }]
}

/** Stop one live teammate without failing the archive if it is already idle. */
function interruptTarget(ctx, agent, sessionId, warnings) {
  if (typeof ctx.subagents?.interrupt !== 'function') return
  try {
    ctx.subagents.interrupt(sessionId, { kind: 'ancestor', agent })
  } catch (error) {
    warnings.push(`could not interrupt "${sessionId}" before archiving it: ${messageFrom(error)}`)
  }
}

/**
 * Resolve one direct teammate. Nested children belong to their owning member
 * and are not team members, so they are refused instead of silently archived.
 */
async function resolveTeamMember(ctx, agent, reference, signal) {
  const wanted = typeof reference === 'string' ? reference.trim() : ''
  if (wanted === '') throw new Error('member is required for archive, restore and reset')
  const service = ctx.subagents
  if (service === undefined || typeof service.rootOf !== 'function' || typeof service.listDescendants !== 'function') {
    throw new Error('the subagent service is unavailable, so the team roster cannot be read')
  }
  const rootAgent = service.rootOf(agent) ?? agent
  const entries = await service.listDescendants(rootAgent.id, signal)
  const all = Array.isArray(entries) ? entries : []
  if (wanted === 'lead' || wanted === rootAgent.id || wanted === agent.id) {
    throw new Error('the Lead is not a teammate; archive or reset a member of the team instead')
  }
  const byId = all.find((entry) => entry?.id === wanted)
  const byPath = all.find((entry) => entry?.path === wanted)
  const entry = byId ?? byPath
  if (entry === undefined) {
    throw new Error(`no teammate named "${wanted}" is recorded under this Lead; call list_agents for the current team`)
  }
  const path = typeof entry.path === 'string' ? entry.path : ''
  const root = await projectRootOf(ctx, agent)
  const legacy = await legacyTeamMembers(ctx, rootAgent.id)
  const tracked = recordsForLead(root, rootAgent.id, all, legacy)
  const record = tracked.get(entry.id)
  const historical = legacy.get(entry.id)
  // A nested child has a slash in its path and is scoped to its own member.
  // Membership needs a record from this preset's ledger or the old session
  // team log; an arbitrary child another plugin created is not a teammate.
  if (path.includes('/')) {
    throw new Error(`"${wanted}" is not a direct teammate; a member's own subagent belongs to that member`)
  }
  if (record === undefined && historical === undefined) {
    throw new Error(`"${wanted}" is not a Research Team member; list_agents shows the team this preset created`)
  }
  const name = path !== '' ? path : historical?.name ?? record?.name ?? entry.id
  const role = (record?.role || matchRoleName(name))
  if (role === undefined) {
    throw new Error(`"${wanted}" is not a Research Team member; list_agents shows the team this preset created`)
  }
  const host = hostArchiveState(ctx, entry.id)
  const archived = host === true || (host === undefined && record?.archived === true)
  let status = archived ? 'archived' : 'inactive'
  try {
    const live = ctx.agents?.get?.(entry.id)
    if (archived === false && live?.status === 'running') status = 'running'
  } catch {}
  return {
    id: entry.id,
    name,
    role,
    archived,
    status,
    path,
    record,
    root,
    tracked,
    entries: all,
    rootAgent
  }
}

function memberSummary(member) {
  return {
    id: member.id,
    name: member.name,
    role: member.role ?? '',
    status: member.status,
    archived: member.archived === true
  }
}

function appendArchiveRecord(member, archived, extra, warnings) {
  if (member.root === undefined) {
    warnings.push('the project root could not be resolved; the archive is durable in the host but the panel ledger was not updated')
    return
  }
  const at = new Date().toISOString()
  const wrote = appendMemberRow(member.root, {
    id: member.id,
    leadId: member.rootAgent.id,
    name: member.name,
    role: typeof member.role === 'string' ? member.role : '',
    at,
    archived: archived === true,
    ...(archived === true ? { archivedAt: at } : {}),
    ...(extra ?? {})
  })
  if (wrote === false) warnings.push('the project ledger could not be updated; the panel may still list this member')
}

async function archiveMember(ctx, agent, member, reason, warnings, extra) {
  const detail = {
    ...(reason === undefined || (typeof reason === 'string' && reason.trim() === '') ? {} : { reason }),
    ...(extra ?? {})
  }
  if (member.archived === true) {
    // Last row wins when the roster is read, so an already-archived member
    // keeps the reason and trigger it was archived with unless this call
    // supplies a new one.
    const prior = member.record === null || typeof member.record !== 'object' ? {} : member.record
    const carried = {
      ...(typeof prior.reason === 'string' && prior.reason !== '' ? { reason: prior.reason } : {}),
      ...(typeof prior.trigger === 'string' && prior.trigger !== '' ? { trigger: prior.trigger } : {}),
      ...detail
    }
    appendArchiveRecord(member, true, { already: true, ...carried }, warnings)
    return { applied: false, already: true }
  }
  const registry = ctx.workspaceRegistry
  if (registry === undefined || typeof registry.archiveSession !== 'function') {
    throw new Error('this DSH build does not expose workspaceRegistry.archiveSession; use interrupt_agent to stop the member, or archive the whole session')
  }
  requireSafeHandoff(member)
  await registry.archiveSession(member.id)
  interruptTarget(ctx, agent, member.id, warnings)
  appendArchiveRecord(member, true, detail, warnings)
  member.archived = true
  member.status = 'archived'
  return { applied: true, already: false }
}

async function restoreMember(ctx, member, warnings) {
  const registry = ctx.workspaceRegistry
  if (registry === undefined || typeof registry.unarchiveSession !== 'function') {
    throw new Error('this DSH build does not expose workspaceRegistry.unarchiveSession')
  }
  const wasArchived = member.archived === true
  await registry.unarchiveSession(member.id)
  appendArchiveRecord(member, false, {}, warnings)
  member.archived = false
  member.status = 'inactive'
  return { applied: true, wasArchived }
}

async function listTeamMembers(ctx, agent, signal, changingRole) {
  const service = ctx.subagents
  if (service === undefined || typeof service.rootOf !== 'function' || typeof service.listDescendants !== 'function') {
    throw new Error('the subagent service is unavailable, so the team roster cannot be read')
  }
  const rootAgent = service.rootOf(agent) ?? agent
  const entries = await service.listDescendants(rootAgent.id, signal)
  const all = Array.isArray(entries) ? entries : []
  const root = await projectRootOf(ctx, agent)
  const legacy = await legacyTeamMembers(ctx, rootAgent.id)
  const tracked = recordsForLead(root, rootAgent.id, all, legacy)
  const active = []
  const archived = []
  const seen = new Set()
  for (const entry of all) {
    if (entry === null || typeof entry !== 'object') continue
    if (entry.kind === 'diagnostic' || entry.mode !== 'continuable') continue
    if (typeof entry.id !== 'string' || entry.id === '' || seen.has(entry.id)) continue
    const path = typeof entry.path === 'string' ? entry.path : ''
    const record = tracked.get(entry.id)
    const historical = legacy.get(entry.id)
    if (path.includes('/')) continue
    const name = path !== '' ? path : historical?.name ?? record?.name ?? entry.id
    const role = (record?.role || matchRoleName(name))
    if (record === undefined && historical === undefined) {
      // An unrelated, idle catalog alias can predate the first team member.
      // Once a role exists, an untracked successor is not proof of a free slot.
      if (changingRole && new RegExp(`^${changingRole}(?:-[0-9]+)?$`).test(path) && !hostArchived(ctx, entry.id)) {
        const prior = [...tracked.values()].some(row => row.role === changingRole)
        if (prior || ctx.agents?.get?.(entry.id)?.status === 'running') {
          throw new Error(`Untracked host alias ${path}; reconcile the team ledger before changing ${changingRole}.`)
        }
      }
      continue
    }
    if (role === undefined) continue
    seen.add(entry.id)
    const host = hostArchiveState(ctx, entry.id)
    const isArchived = host === true || (host === undefined && record?.archived === true)
    let status = isArchived ? 'archived' : 'inactive'
    try {
      const live = ctx.agents?.get?.(entry.id)
      if (isArchived === false && live?.status === 'running') status = 'running'
    } catch {}
    const row = {
      id: entry.id,
      name,
      role: role ?? '',
      status,
      archived: isArchived,
      ...(record?.archivedAt === undefined ? {} : { archivedAt: record.archivedAt }),
      ...(record?.reason === undefined ? {} : { reason: record.reason }),
      ...(record?.trigger === undefined ? {} : { trigger: record.trigger })
    }
    if (isArchived) archived.push(row)
    else active.push(row)
  }
  for (const [id, record] of tracked) {
    if (seen.has(id) || record.archived !== true) continue
    seen.add(id)
    archived.push({
      id,
      name: record.name,
      role: record.role ?? '',
      status: 'archived',
      archived: true,
      ...(record.archivedAt === undefined ? {} : { archivedAt: record.archivedAt }),
      ...(record.reason === undefined ? {} : { reason: record.reason }),
      ...(record.trigger === undefined ? {} : { trigger: record.trigger })
    })
  }
  if (!changingRole && root && active.length) {
    const assess = createHealthReader(root)
    for (const row of active) row.health = assess(row)
  }
  return { op: 'list', lead: { id: rootAgent.id, name: 'lead' }, active, archived }
}

function renderMember(value) {
  if (value?.op === 'checkpoint') return [{type:'text', text:JSON.stringify(value)}]
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  const lines = []
  if (value?.op === 'list') {
    const active = Array.isArray(value.active) ? value.active : []
    const archived = Array.isArray(value.archived) ? value.archived : []
    lines.push(`Team members (${active.length} active, ${archived.length} archived)`)
    for (const row of active) lines.push(`- ${row.name} · ${row.role || 'member'} · ${row.status}${row.health ? ` · ${row.health.level}: ${row.health.reasons.join(', ') || 'continuity'}` : ''}`)
    for (const row of archived) {
      const trigger = row.trigger === undefined ? '' : ` [${row.trigger}]`
      const detail = row.reason === undefined ? '' : ` · ${row.reason}`
      lines.push(`- ${row.name} · ${row.role || 'member'} · archived${trigger}${detail}`)
    }
    if (active.length === 0 && archived.length === 0) lines.push('- no teammates')
    return [{ type: 'text', text: lines.join('\n') }]
  }
  const member = value?.member
  if (member === undefined || member === null) {
    return [{ type: 'text', text: 'Team membership changed, but the result carried no member row.' }]
  }
  if (value.op === 'assess') {
    lines.push(`Member assessment for ${member.name} (not an automatic reset): ${JSON.stringify(value.health)}`)
  } else if (value.op === 'archive') {
    lines.push(`Archived teammate "${member.name}" (${member.id}, role ${member.role || 'member'}).`)
    if (value.archive?.already === true) lines.push('It was already archived.')
    lines.push('DSH reserves its name for this Lead session, so it cannot be used again; op=reset starts a fresh member of the same role, and op=restore revives this one.')
  } else if (value.op === 'restore') {
    lines.push(`Restored teammate "${member.name}" (${member.id}, role ${member.role || 'member'}).`)
    lines.push('Its earlier conversation is intact; send it a new task when it should work again.')
  } else if (value.op === 'reset') {
    const replaced = value.replaced
    const started = value.started
    lines.push(`Replaced teammate "${replaced?.name ?? '?'}" with "${started?.name ?? member.name}" (role ${member.role || 'member'}).`)
    if (replaced?.archived === true) lines.push(`The old member was archived; its name stays reserved.`)
    lines.push(`Address the replacement as "${started?.name ?? member.name}"; its worklog owner remains "${member.role || 'the role'}".`)
  } else {
    lines.push(`Teammate "${member.name}" (${member.id}, role ${member.role || 'member'}) is ${member.status}.`)
  }
  for (const warning of Array.isArray(value.warnings) ? value.warnings : []) lines.push(`warning: ${warning}`)
  return [{ type: 'text', text: lines.join('\n') }]
}

function renderRoutes(value) {
  const lines = []
  if (value === null || typeof value !== 'object') {
    return [{ type: 'text', text: 'No Research Team model routes are configured.' }]
  }
  const profile = value.profile === undefined ? 'unknown profile' : `profile "${String(value.profile)}"`
  lines.push(`Research Team model routes (${profile})`)
  if (value.file !== undefined) lines.push(`settings file: ${String(value.file)}`)
  const routes = value.routes !== null && typeof value.routes === 'object' ? value.routes : {}
  for (const role of ROLE_NAMES) {
    const route = routes[role]
    if (route === undefined) {
      lines.push(`${role}: inherit (Lead route)`)
      continue
    }
    const effort = route.reasoningEffort === undefined ? '' : ` effort=${String(route.reasoningEffort)}`
    lines.push(`${role}: ${String(route.provider)}/${String(route.model)}${effort}`)
  }
  if (typeof value.error === 'string') lines.push(`note: ${value.error}`)
  return [{ type: 'text', text: lines.join('\n') }]
}

/**
 * Start one teammate on its role route and apply its sandbox mode. Both the
 * public spawn tool and the member-reset path use this, so a replacement gets
 * exactly the route, prompt injection and permission envelope of a fresh spawn.
 * The caller owns the Lead check, name policy and team-mode switch.
 */
async function spawnTeammate(ctx, agent, spec, exec, runtime) {
  if (runtime.patchError !== undefined) {
    throw new Error(`teammate creation is unavailable: ${runtime.patchError}`)
  }
  const role = spec.role
  if (typeof role !== 'string' || TEAMMATE_ROLES.includes(role) === false) {
    throw new Error(`the team is limited to the eight standard roles (${TEAMMATE_ROLES.join(', ')})`)
  }
  // The host stores the first task as an inbox message and requires every part
  // to survive a JSON round trip. A missing prompt becomes `{ text: undefined }`,
  // which the host rejects with an opaque "agent/inbox/spliced carries
  // non-JSON-serializable data"; fail here instead, where the caller can fix it.
  if (typeof spec.prompt !== 'string' || spec.prompt.trim() === '') {
    throw new Error('a teammate needs a first task: pass prompt with the work the new teammate starts on (the role brief is injected separately)')
  }
  if (typeof spec.description !== 'string' || spec.description.trim() === '') {
    throw new Error('a teammate needs a short description of the responsibility it takes')
  }
  const context = spec.context === 'fork' ? 'fork' : 'fresh'
  const explicit = spec.model === undefined ? undefined : readModel({ model: spec.model })
  const resolved = explicit === undefined
    ? resolveConfiguredRoute(role)
    : { role, route: explicit, source: 'explicit' }
  const requestedModel = resolved.route
  const provider = context === 'fork' ? runtime.forkProvider : runtime.freshProvider
  const signal = exec?.signal === undefined ? new AbortController().signal : exec.signal
  const spawn = () =>
    ctx.subagents.startActivation({
      provider,
      label: spec.description,
      ...(typeof spec.name === 'string' && spec.name !== '' ? { name: spec.name } : {}),
      prompt: [{ type: 'text', text: spec.prompt }],
      parent: agent,
      signal,
      delivery: 'parent'
    })
  const started = requestedModel === undefined
    ? await spawn()
    : await modeledSpawn.run({ caller: agent, agentOptions: requestedModel }, spawn)
  const sessionId = started !== null && typeof started === 'object'
    ? (typeof started.childId === 'string' ? started.childId : typeof started.id === 'string' ? started.id : undefined)
    : undefined
  if (sessionId !== undefined) rememberRole(sessionId, role)
  const memberName = started !== null && typeof started === 'object' && typeof started.name === 'string'
    ? started.name
    : spec.name
  let live
  if (sessionId !== undefined) {
    try { live = ctx.agents.get(sessionId) } catch { live = undefined }
  }
  if (live !== undefined) rememberRole(live, role)
  const member = {
    id: sessionId,
    name: memberName,
    status: live?.status === 'running' ? 'running' : 'provisioning',
    model: typeof live?.options?.model === 'string' ? live.options.model : requestedModel?.model
  }
  const inherited = leadModeOf(ctx, agent)
  const permission = permissionFor(resolved.role, spec.permission, inherited)
  const permissionResult = await applyPermission(ctx, sessionId, permission, signal, runtime.readOnlySessions)
  await rememberTeammate(ctx, agent, sessionId, memberName, resolved.role)
  let warning
  if (requestedModel !== undefined && typeof member?.model === 'string' && member.model !== requestedModel.model) {
    warning = `requested model ${requestedModel.model} but the child reports ${member.model}; the activation patch may be incompatible with this DSH build.`
  }
  return {
    member,
    ...(sessionId === undefined ? {} : { sessionId }),
    permission: permissionResult,
    ...(requestedModel === undefined ? {} : { requestedModel }),
    ...(resolved.role === undefined ? {} : { role: resolved.role }),
    ...(resolved.source === undefined ? {} : { routeSource: resolved.source }),
    ...(resolved.diagnostics === undefined ? {} : { diagnostics: resolved.diagnostics }),
    ...(warning === undefined ? {} : { warning })
  }
}

export function apply(ctx, config = {}) {
  if (config.enabled !== true) return () => {}
  const checkpoint = continuity(ctx)

  const freshProvider = typeof config.freshProvider === 'string' && config.freshProvider !== ''
    ? config.freshProvider
    : 'spawn'
  const forkProvider = typeof config.forkProvider === 'string' && config.forkProvider !== ''
    ? config.forkProvider
    : 'fork'

  let disposePatch = () => {}
  let patchError
  try {
    disposePatch = patchStartActivation(ctx.subagents)
  } catch (error) {
    patchError = messageFrom(error)
    ctx.logger?.warn?.(`research-modeled-teammates: ${patchError}`)
  }

  // Make the boot-time state visible in the log: a session opened before the
  // settings page was ever saved used to inherit every role silently.
  try {
    const table = readRouteTable()
    const configured = Object.keys(table.routes)
    const profile = table.profile === undefined ? 'no profile' : `profile "${table.profile}"`
    ctx.logger?.info?.(
      `research-modeled-teammates: ${configured.length}/${ROLE_NAMES.length} role routes resolved (${profile})` +
      (configured.length > 0 ? `: ${configured.join(', ')}` : '') +
      (table.error === undefined ? '' : `; ${table.error}`)
    )
  } catch (error) {
    ctx.logger?.warn?.(`research-modeled-teammates: route self-check failed: ${messageFrom(error)}`)
  }

  // Belt to the sandbox-mode braces: if a read-only session's `sandbox/mode`
  // event could not be written (or a host build ignores it), refuse the file
  // writing tools for that session instead of leaving the envelope advisory.
  const readOnlySessions = new Set()
  const disposeGuard = typeof ctx.tools.guard === 'function'
    ? ctx.tools.guard((execution) => {
        const session = execution === null || execution === undefined || execution.agent === undefined
          ? undefined
          : execution.agent.session
        if (session === undefined || typeof session.id !== 'string' || !readOnlySessions.has(session.id)) return undefined
        if (typeof execution.name !== 'string' || !FILE_WRITE_TOOLS.has(execution.name)) return undefined
        if (overrideModeOf(ctx, session) === 'read-only') return undefined
        return `this teammate is read-only: "${execution.name}" cannot modify files. Report what needs to change instead of retrying with another write tool.`
      })
    : () => {}

  const disposeRoutesTool = ctx.tools.register({
    name: 'research_team_routes',
    description:
      'Read the per-role default provider/model configured for the Research Team in the Plugins page. Read-only. Call it before spawning teammates when you need to know which route a role will get, instead of guessing provider or model names.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return renderRoutes(value)
      }
    },
    async execute() {
      const table = readRouteTable()
      return {
        profile: table.profile,
        activeProfileId: table.activeProfileId,
        file: table.file,
        routes: table.routes,
        ...(table.error === undefined ? {} : { error: table.error })
      }
    }
  })

  const disposeTool = ctx.tools.register({
    name: 'spawn_teammate_with_model',
    description:
      'Create one durable teammate on the route configured for its role in the Plugins page. The team is limited to the eight standard roles (advisor, researcher, data, designer, builder, runner, reviewer, writer); a custom name is refused. The tool allocates the alias for the role and returns it: the first member of a role is <role>-1, the next <role>-2, and so on; address the member by the returned alias, while the worklog owner stays the role. A role can have only one active member: reuse the active member, or replace it with research_team_member op=reset. Omit model to use the configured default; this is not the same as spawn_teammate. Pass model {provider, model, reasoningEffort} to override. If the role has no configured route, the teammate inherits the Lead route and the result says so in diagnostics. The teammate runs the same preset as the Lead, and its role brief is injected into that child session\'s system prompt automatically; the task message carries only the work, not the brief. The advisor spawns read-only; every other role, the reviewer included, inherits the Lead sandbox mode. Pass permission to override. Only the Lead can call this tool.',
    parameters: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'The role it plays, one of advisor, researcher, data, designer, builder, runner, reviewer, writer. The tool allocates the next free alias for that role (for example builder-1, then builder-2). Optional when role is given.' },
        description: { type: 'string', description: 'Short description of the delegated responsibility.' },
        prompt: { type: 'string', description: 'Complete initial task for the teammate.' },
        context: { type: 'string', enum: ['fresh', 'fork'], description: 'Start mode; defaults to fresh.' },
        model: {
          type: 'object',
          description: 'Optional route override: { provider, model, reasoningEffort? }.',
          properties: {
            provider: { type: 'string' },
            model: { type: 'string' },
            reasoningEffort: { type: 'string' }
          },
          required: ['provider', 'model'],
          additionalProperties: false
        },
        permission: {
          type: 'string',
          enum: ['read-only', 'workspace-write', 'danger-full-access'],
          description: "Sandbox permission for the teammate session. Defaults to read-only for the advisor role and to the Lead's current sandbox mode for every other role, the reviewer included; pass a value only to override that default."
        },
        role: {
          type: 'string',
          enum: ['advisor', 'researcher', 'data', 'designer', 'builder', 'runner', 'reviewer', 'writer'],
          description: 'Role this teammate plays, one of the eight standard roles. The tool allocates the next free alias for the role and returns it (the first is <role>-1, then <role>-2). The child session receives this role\'s brief in its system prompt; the task message carries only the work. Omit it only when name already is the role; any other name is refused.'
        }
      },
      required: ['description', 'prompt'],
      additionalProperties: false
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return render(value)
      }
    },
    async execute(args, exec) {
      if (patchError !== undefined) {
        throw new Error(`spawn_teammate_with_model is unavailable: ${patchError}`)
      }
      const agent = exec === null || exec === undefined ? undefined : exec.agent
      if (agent === undefined) {
        throw new Error('spawn_teammate_with_model requires a calling agent')
      }
      await ensureTeamMode(ctx, agent)
      const header = agent.session?.header
      if (header?.origin === 'subagent' || (header?.delegationDepth ?? 0) > 0) {
        throw new Error('only the Lead can create teammates; a teammate works on the item the Lead assigned to it')
      }
      const context = args.context === 'fork' ? 'fork' : 'fresh'
      const requestedRole = typeof args.role === 'string' && TEAMMATE_ROLES.includes(args.role)
        ? args.role
        : undefined
      const nameRole = typeof args.name === 'string' && args.name.trim() !== ''
        ? matchRoleName(args.name)
        : undefined
      const role = requestedRole ?? nameRole
      if (role === undefined) {
        throw new Error(`the team is limited to the eight standard roles (${TEAMMATE_ROLES.join(', ')}); name the teammate after the role it plays, for example name: "builder" or role: "builder".`)
      }
      const slug = teammateSlug(args.name === undefined ? role : args.name)
      if (slug !== role) {
        throw new Error(`the teammate's name must be the role it plays; use name: "${role}" (or omit name and pass role: "${role}"), and the tool allocates the next alias (${role}-1, ${role}-2, ...) — not "${args.name}".`)
      }
      return withRoleChange(agent, role, async () => {
      // Ask the host catalog first: it holds every direct child name, including
      // a child whose spawn started but whose ledger row was never written. If
      // the service exists, a failed read fails the spawn instead of falling
      // back to a ledger view that could allocate a name or role twice.
      let roster
      let entries = []
      const service = ctx.subagents
      if (service !== undefined && typeof service.rootOf === 'function' && typeof service.listDescendants === 'function') {
        const rootAgent = service.rootOf(agent) ?? agent
        const listed = await service.listDescendants(rootAgent.id, exec?.signal)
        entries = Array.isArray(listed) ? listed : []
        roster = await listTeamMembers(ctx, agent, exec?.signal, role)
      }
      if (roster !== undefined) {
        const activePeer = roster.active.find((row) => row.role === role)
        if (activePeer !== undefined) {
          throw new Error(`role "${role}" already has an active member "${activePeer.name}"; reuse it, or replace it with research_team_member op=reset when the next work belongs to a new phase`)
        }
      }
      let alias
      if (roster !== undefined) {
        alias = nextRoleAlias(role, usedAliases(entries, [...roster.active, ...roster.archived]))
      } else {
        const root = await projectRootOf(ctx, agent)
        alias = nextRoleAlias(role, usedAliases([], recordsForLead(root, agent.id, [])))
      }
      // The teammate runs the same preset as the Lead. The prompt row reads
      // this role mapping and injects the brief for the child, so the task
      // message carries only the work instead of asking the model to load a
      // skill.
      return spawnTeammate(ctx, agent, {
        role,
        name: alias,
        description: args.description,
        prompt: args.prompt,
        context,
        model: args.model,
        permission: args.permission
      }, exec, { patchError, freshProvider, forkProvider, readOnlySessions })
      })
    }
  })

  const disposeMemberTool = ctx.tools.register({
    name: 'research_team_member',
    description:
      'Lead only. Use list to read active and archived members. At phase changes and after corrections, assess one active member with a complete snapshot of observed facts. Explicitly report unsaved=false only after work is safe. Keep and review favor continuity. Reset is advice; hold blocks retirement. Archive only idle members. Reset archives first, then starts a fresh same-role member with a new reserved alias, role brief and configured route. Pass item for a worklog handoff and prompt for extra instructions, or description and a complete first task in prompt. Keep the worklog owner as the role. If activation is uncertain, inspect the roster before retrying. Restore revives an archived conversation only if the role is free. Never delete or reuse a retired alias.',
    parameters: {
      type: 'object',
      properties: {
        op: {
          type: 'string',
          enum: ['list', 'checkpoint', 'assess', 'archive', 'restore', 'reset'],
          description: 'Before yielding for research results use checkpoint to check every expected return. list reads current health. assess saves a complete snapshot of verified observations for one member. Archive and reset refuse unsafe handoffs. Restore revives an archived member.'
        },
        ...observations,
        ...checkpointFields,
        member: {
          type: 'string',
          description: 'Teammate alias (for example builder-1 or builder-2) or session id. Required for archive, restore and reset.'
        },
        reason: {
          type: 'string',
          description: 'Required for paused, blocked or complete checkpoints. Optional retirement reason for archive or reset.'
        },
        trigger: {
          type: 'string',
          enum: [...RESET_TRIGGERS],
          description: 'Optional classification recorded with an archive or reset: phase-boundary (the next assignment shares no facts with the old session and the work can be briefed from the ledger), context-pressure (the session is long or compacted and the role needs a fresh context), session-recovery (the old session is gone), or other.'
        },
        item: {
          type: 'string',
          description: 'Reset only: worklog item id to hand over. The replacement\'s first task is built from the item record (title, next step, summary, evidence, deliverables, checklist); prompt then carries only the Lead\'s own constraints and may be omitted.'
        },
        description: {
          type: 'string',
          description: 'Reset only: short description of the replacement responsibility. Defaults to the item title when item is given.'
        },
        prompt: {
          type: 'string',
          description: 'Reset only: complete first task for the new member; the role brief is injected by the preset, so carry only the work. When item is given, prompt is optional and carries only the Lead\'s additional constraints.'
        },
        model: {
          type: 'object',
          description: 'Reset only: optional route override: { provider, model, reasoningEffort? }.',
          properties: {
            provider: { type: 'string' },
            model: { type: 'string' },
            reasoningEffort: { type: 'string' }
          },
          required: ['provider', 'model'],
          additionalProperties: false
        },
        permission: {
          type: 'string',
          enum: ['read-only', 'workspace-write', 'danger-full-access'],
          description: 'Reset only: sandbox permission for the replacement. Defaults to read-only for the advisor role and to the Lead\'s current mode otherwise.'
        }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        return renderMember(value)
      }
    },
    async execute(args, exec) {
      const agent = exec === null || exec === undefined ? undefined : exec.agent
      if (agent === undefined) throw new Error('research_team_member requires a calling agent')
      const header = agent.session?.header
      if (header?.origin === 'subagent' || (header?.delegationDepth ?? 0) > 0) {
        throw new Error('only the Lead can change the team; a teammate works on the item the Lead assigned to it')
      }
      await ensureTeamMode(ctx, agent)
      const op = typeof args.op === 'string' ? args.op : ''
      if (['list', 'checkpoint', 'assess', 'archive', 'restore', 'reset'].includes(op) === false) {
        throw new Error(`unknown op "${op}"; expected list, checkpoint, assess, archive, restore or reset`)
      }
      const signal = exec?.signal === undefined ? new AbortController().signal : exec.signal
      if (op !== 'assess' && Object.keys(observations).some(key => args[key] !== undefined)) {
        throw new Error('Record observations with op=assess before changing membership.')
      }
      if (op === 'list') return listTeamMembers(ctx, agent, signal)
      if (op === 'checkpoint') {
        if (args.mode !== 'waiting') return checkpoint(agent, undefined, args, [])
        const root = await projectRootOf(ctx, agent)
        const roster = await listTeamMembers(ctx, agent, signal)
        signal.throwIfAborted?.()
        return checkpoint(agent, root, args, roster.active)
      }
      const initial = await resolveTeamMember(ctx, agent, args.member, signal)
      return withRoleChange(agent, initial.role, async () => {
      const target = await resolveTeamMember(ctx, agent, initial.id, signal)
      if (op === 'assess') {
        if (!target.root || target.archived) throw new Error('Assessment needs an active project member.')
        const input = Object.fromEntries(Object.keys(observations).filter(key => args[key] !== undefined).map(key => [key,args[key]]))
        if (!Object.keys(input).length) throw new Error('Provide observations for assess or use list to read health.')
        if (input.unsaved === undefined && memberHealth(target.root, target).unsaved) {
          throw new Error('Explicitly confirm unsaved=false after saving work, or retain unsaved=true.')
        }
        return { op, member: memberSummary(target), health: recordAssessment(target.root, target, input) }
      }
      const warnings = []
      if (op === 'archive') {
        const trigger = resetTriggerOf(args.trigger)
        const status = await archiveMember(ctx, agent, target, args.reason, warnings, trigger === undefined ? {} : { trigger })
        return {
          op: 'archive',
          member: memberSummary(target),
          archive: status,
          ...(trigger === undefined ? {} : { trigger }),
          ...(warnings.length === 0 ? {} : { warnings })
        }
      }
      if (op === 'restore') {
        const roster = await listTeamMembers(ctx, agent, signal, target.role)
        const peer = roster.active.find((row) => row.id !== target.id && row.role === target.role)
        if (peer !== undefined) {
          throw new Error(`cannot restore "${target.name}": "${peer.name}" is already an active member of role "${target.role}"; one active member per role. Archive "${peer.name}" first, or keep using it`)
        }
        const status = await restoreMember(ctx, target, warnings)
        return {
          op: 'restore',
          member: memberSummary(target),
          restore: status,
          ...(warnings.length === 0 ? {} : { warnings })
        }
      }
      // Validate before archiving. Only then start the replacement.
      if (typeof target.role !== 'string' || TEAMMATE_ROLES.includes(target.role) === false) {
        throw new Error(`"${target.name}" has no recorded standard role, so it cannot be replaced; archive it instead`)
      }
      if (target.archived === true) {
        throw new Error(`"${target.name}" is already archived; use spawn_teammate_with_model to create the next ${target.role} member instead`)
      }
      const roster = await listTeamMembers(ctx, agent, signal, target.role)
      const peer = roster.active.find((row) => row.id !== target.id && row.role === target.role)
      if (peer !== undefined) {
        throw new Error(`cannot reset "${target.name}": "${peer.name}" is already an active member of role "${target.role}"; one active member per role. Archive "${peer.name}" first`)
      }
      const trigger = resetTriggerOf(args.trigger)
      let item
      if (args.item !== undefined) {
        if (typeof args.item !== 'string' || args.item.trim() === '') {
          throw new Error('item must be a non-empty work item id')
        }
        if (typeof target.root !== 'string' || target.root === '') {
          throw new Error('the project root could not be resolved, so the handoff item cannot be read')
        }
        item = readItem(target.root, args.item.trim())
        if (item === undefined) {
          throw new Error(`no work item "${args.item}" exists in the project worklog; create it with research_worklog op=update first, or omit item and pass prompt`)
        }
        if (item.owner !== '' && item.owner !== target.role) {
          throw new Error(`work item "${item.id}" is owned by "${item.owner}", not "${target.role}"; reset can only hand over an item of the member's role`)
        }
      }
      const instruction = typeof args.prompt === 'string' ? args.prompt.trim() : ''
      if (instruction === '' && item === undefined) {
        throw new Error('reset requires the first task prompt for the replacement, or an item to brief it from')
      }
      const description = typeof args.description === 'string' && args.description.trim() !== ''
        ? args.description
        : item !== undefined ? `Take over ${item.id}: ${item.title}` : ''
      if (description.trim() === '') {
        throw new Error('reset requires a short description for the replacement')
      }
      const health = requireSafeHandoff(target,item)
      const policy = readPolicy(target.root)
      if (policy.error) throw new Error(policy.error)
      if (target.archived === false && typeof ctx.workspaceRegistry?.archiveSession !== 'function') {
        throw new Error('this DSH build cannot archive the old member, so reset would leave two members of the role; archive it first or use interrupt_agent')
      }
      if (typeof ctx.subagents?.startActivation !== 'function') {
        throw new Error('the subagent service cannot start a replacement')
      }
      const used = usedAliases(target.entries, [...roster.active, ...roster.archived])
      used.add(target.name)
      const name = nextRoleAlias(target.role, used)
      const registry = ctx.workspaceRegistry
      if (typeof registry.unarchiveSession !== 'function') throw new Error('Reset requires unarchiveSession for recovery.')
      signal.throwIfAborted?.()
      // Without stopActivity the host rejects live work instead of killing it.
      await registry.archiveSession(target.id)
      let started
      try {
        const current = item && readItem(target.root, item.id)
        if (!isDeepStrictEqual(current,item)) throw new Error('Work item changed during handoff; reassess.')
        const verified = requireSafeHandoff(target, current)
        if (!isDeepStrictEqual(readPolicy(target.root),policy)) throw new Error('Project requirements changed during handoff; reassess.')
        const firstTask = [current === undefined ? args.prompt : handoffPrompt(current, target.role, instruction),
          policy.revision ? `Project policy data: ${JSON.stringify(policy)}` : '',
          verified.lastOutput ? `Last verified output: ${verified.lastOutput}` : '',
          verified.handoff ? `Handoff record: ${verified.handoff}` : ''
        ].filter(Boolean).join('\n')
        started = await spawnTeammate(ctx, agent, {
          role: target.role, name, description, prompt: firstTask, context: 'fresh',
          model: args.model, permission: args.permission
        }, exec, { patchError, freshProvider, forkProvider, readOnlySessions })
        if (!started.sessionId) throw new Error('Replacement returned no session id')
      } catch (error) {
        // Activation may have committed before the caller saw an error.
        let entries
        try { entries = await ctx.subagents.listDescendants(target.rootAgent.id, new AbortController().signal) } catch {}
        const child = Array.isArray(entries) && entries.find(entry => entry.path === name)
        if (!Array.isArray(entries) || child || entries.some(entry => entry.kind === 'diagnostic')) {
          if (child?.id) await rememberTeammate(ctx, agent, child.id, name, target.role)
          appendArchiveRecord(target, true, {reason:'Replacement activation requires reconciliation'}, warnings)
          throw new Error(`${messageFrom(error)}; kept ${target.name} archived. Inspect ${name} and reconcile before retrying.`)
        }
        try { await registry.unarchiveSession(target.id) } catch (rollback) {
          appendArchiveRecord(target,true,{reason:'Reset rollback failed'},warnings)
          throw new Error(`${messageFrom(error)}; recovery failed: ${messageFrom(rollback)}. Check the roster before restoring ${target.name}.`)
        }
        throw error
      }
      interruptTarget(ctx, agent, target.id, warnings)
      appendArchiveRecord(target,true,{reason:args.reason || health.reasons.join(', '), trigger},warnings)
      target.archived = true
      target.status = 'archived'
      const archive = { applied:true, already:false }
      const replacement = {
        ...started.member,
        role: target.role
      }
      return {
        op: 'reset',
        member: replacement,
        replaced: memberSummary(target),
        started: {
          id: started.sessionId,
          name: replacement.name,
          role: target.role,
          status: replacement.status
        },
        archive,
        ...(trigger === undefined ? {} : { trigger }),
        ...(item === undefined ? {} : { item: { id: item.id, title: item.title } }),
        ...(started.permission === undefined ? {} : { permission: started.permission }),
        ...(started.requestedModel === undefined ? {} : { requestedModel: started.requestedModel }),
        ...(started.routeSource === undefined ? {} : { routeSource: started.routeSource }),
        ...(started.diagnostics === undefined ? {} : { diagnostics: started.diagnostics }),
        ...(warnings.length === 0 ? {} : { warnings })
      }
      })
    }
  })

  return () => {
    disposeGuard()
    readOnlySessions.clear()
    disposeMemberTool()
    disposeTool()
    disposeRoutesTool()
    disposePatch()
  }
}
