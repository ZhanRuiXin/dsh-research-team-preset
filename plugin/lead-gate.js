/**
 * The Lead's execution gate.
 *
 * The preset's division of labour is not advice: the Lead may read, keep the
 * ledger, dispatch, integrate and deliver, but it does not write project files,
 * run commands, or drive specialist records. Two mechanisms enforce that:
 *
 * - `restrictLeadTools` removes the file/command tools from a root agent's
 *   visible tool set, so the Lead never reaches for them in the first place.
 * - `leadToolDenial` is a last-line guard for tools that must stay visible
 *   because they also have read operations (`research_experiment` and the
 *   library/literature tools). It denies only the write operations.
 *
 * `run_code` is the PTC program entry, not a direct effect tool: in the PTC
 * tool form every ordinary tool call is wrapped in it, so denying the entry
 * makes the Lead's allowed tools unreachable. It is therefore allowed as an
 * entry, while the tools a program calls remain restricted and guarded. This
 * gate is a workflow boundary, not a code sandbox: a program runs as Node
 * code in the Lead's session, so the Lead must use it only for the tool
 * bindings, never for process, filesystem, or child-process APIs.
 *
 * A subagent is identified by `session.header.origin === 'subagent'`; it is a
 * teammate, not the Lead, so the gate does not apply to it.
 *
 * The gate applies only to a research-team Lead, not to every root session:
 * the plugin can be active in a profile where a session was created under
 * another preset. A root is gated when its header names `research-team`, or
 * when the preset selection marked it; an explicit unmark wins, so switching
 * away releases the gate.
 */

/** Preset id whose root session is the research Lead. */
export const RESEARCH_PRESET_ID = 'research-team'

/** Preset id whose root session is the single main researcher. */
export const RESEARCH_LITE_PRESET_ID = 'research-lite'

/**
 * Tools a root agent may never call directly: they produce files, commands or
 * jobs, or they bypass the named team with a temporary subagent.
 */
export const LEAD_DENIED_TOOLS = Object.freeze([
  'write',
  'edit',
  'apply_patch',
  'bash',
  'shell',
  'pwsh',
  'ops_write_file',
  'ops_edit_file',
  'ops_replace',
  'ops_copy',
  'ops_move',
  'ops_remove',
  'ops_bash',
  'terminal_open',
  'terminal_send',
  'terminal_close',
  'terminal_signal',
  'remote_ssh_exec',
  'remote_ssh_write',
  'remote_ssh_delete',
  'remote_ssh_move',
  'remote_ssh_mkdir',
  'remote_ssh_push',
  'job_kill',
  'subagent',
  'subagent_fork'
])

/** Temporary delegation tools the Lead does not use; a member may. */
const LEAD_DENIED_SUBAGENT_TOOLS = new Set(['subagent', 'subagent_fork'])

/** The reserved PTC program entry that carries every ordinary tool call. */
export const LEAD_PTC_ENTRY_TOOL = 'run_code'

/**
 * The subset passed to `tools.restrict`. The PTC entry is reserved and cannot
 * be named in a restriction mask; it is not a direct effect tool either, so
 * only the tools a program calls are masked.
 */
export const LEAD_RESTRICTED_TOOLS = Object.freeze(
  LEAD_DENIED_TOOLS.filter(name => name !== LEAD_PTC_ENTRY_TOOL)
)

/** Write operations on tools that must stay visible for their read operations. */
const LEAD_DENIED_OPS = Object.freeze({
  research_experiment: new Set(['register', 'start', 'finish']),
  research_literature: new Set(['category', 'removeCategory', 'add', 'remove']),
  research_zotero: new Set([
    'create', 'update', 'attach', 'note', 'noteUpdate', 'noteDelete', 'tags',
    'collections', 'collection', 'collectionUpdate', 'collectionDelete',
    'delete', 'restore', 'saveSearch', 'deleteSavedSearch', 'fulltextPut', 'tagDelete'
  ]),
  research_design: new Set(['save']),
  research_evidence: new Set(['append'])
})

/** Human-readable owner for a denied operation. */
const OWNER_HINT = Object.freeze({
  research_experiment: 'runner',
  research_literature: 'researcher',
  research_zotero: 'researcher',
  research_design: 'designer',
  research_evidence: 'researcher'
})

/** True when the agent is a teammate rather than the root Lead. */
export function isWorkerAgent(agent) {
  return agent !== null && agent !== undefined && agent?.session?.header?.origin === 'subagent'
}

/**
 * Explicit gate overrides keyed by Agent: true when a session was selected
 * into the preset after creation, false when it switched away. A missing
 * override asks the live preset reader, then falls back to the creation-time
 * preset in the session header.
 */
const LEAD_ROOT_GATE = new WeakMap()

/**
 * The live preset readers the host offers. The session header records the
 * preset a session was created with and never changes, so a session switched
 * from research-team to another preset would still look like a Lead. The
 * registry projection is the authority; the header is only the fallback for a
 * host without that service.
 */
let leadPresetReader

/**
 * Install the function that reads the current preset of an Agent's session.
 * It returns the preset id, `null` when no selection is recorded, or
 * `undefined` when the host cannot answer.
 * @param {((agent: unknown) => string | null | undefined) | undefined} reader
 */
export function setLeadPresetReader(reader) {
  leadPresetReader = typeof reader === 'function' ? reader : undefined
}

/**
 * The restriction layer installed on a Lead's tool view. Restricting is
 * idempotent and reversible: switching the session away from the preset must
 * hand the missing tools back instead of leaving the session half-gated.
 */
const LEAD_TOOL_RESTRICTIONS = new WeakMap()

function isTrackableAgent(agent) {
  return agent !== null && typeof agent === 'object'
}

/** Mark a root as running the research preset, even if its header says otherwise. */
export function markLeadRoot(agent) {
  if (isTrackableAgent(agent) === false || isWorkerAgent(agent)) return
  LEAD_ROOT_GATE.set(agent, true)
}

/** Release the gate explicitly, overriding a creation-time research header. */
export function unmarkLeadRoot(agent) {
  if (isTrackableAgent(agent) === false) return
  LEAD_ROOT_GATE.set(agent, false)
  releaseLeadTools(agent)
}

/** True when the agent is a root running the research preset. */
export function isLeadRoot(agent) {
  if (isTrackableAgent(agent) === false || isWorkerAgent(agent)) return false
  // The live composition wins: a mark from creation time must not keep a
  // session gated after it was recomposed into another preset.
  if (leadPresetReader !== undefined) {
    let current
    try {
      current = leadPresetReader(agent)
    } catch {
      current = undefined
    }
    if (typeof current === 'string') return current === RESEARCH_PRESET_ID
  }
  const override = LEAD_ROOT_GATE.get(agent)
  if (override !== undefined) return override
  return agent?.session?.header?.agentPreset === RESEARCH_PRESET_ID
}

/**
 * True when the agent is a root session running the research-lite preset.
 * It uses the same live-preset authority as `isLeadRoot`, so a session that
 * switched presets does not keep the gate or the mode of its creation header.
 * @param {unknown} agent
 */
export function isLiteRoot(agent) {
  if (isTrackableAgent(agent) === false || isWorkerAgent(agent)) return false
  if (leadPresetReader !== undefined) {
    let current
    try {
      current = leadPresetReader(agent)
    } catch {
      current = undefined
    }
    if (typeof current === 'string') return current === RESEARCH_LITE_PRESET_ID
  }
  return agent?.session?.header?.agentPreset === RESEARCH_LITE_PRESET_ID
}

/** True when the execution belongs to the root Lead. */
export function isLeadExecution(execution) {
  return execution !== null && execution !== undefined && isWorkerAgent(execution.agent) === false
}

/**
 * Remove the writing/execution tools from a root Agent's tool view.
 * A teammate's own context is untouched, so a builder/runner can still write.
 * @param {unknown} agent
 */
export function restrictLeadTools(agent) {
  if (isLeadRoot(agent) === false) return
  const restrict = agent?.ctx?.tools?.restrict
  if (typeof restrict !== 'function') return
  if (LEAD_TOOL_RESTRICTIONS.has(agent)) return
  try {
    const dispose = restrict.call(agent.ctx.tools, { deny: LEAD_RESTRICTED_TOOLS })
    if (typeof dispose === 'function') LEAD_TOOL_RESTRICTIONS.set(agent, dispose)
  } catch {
    // A host without tool restriction still has the guard below.
  }
}

/**
 * Undo `restrictLeadTools` so a session that left the preset gets its tools
 * back. Safe to call on an agent that was never restricted.
 * @param {unknown} agent
 */
export function releaseLeadTools(agent) {
  if (isTrackableAgent(agent) === false) return
  const dispose = LEAD_TOOL_RESTRICTIONS.get(agent)
  if (dispose === undefined) return
  LEAD_TOOL_RESTRICTIONS.delete(agent)
  try {
    dispose()
  } catch {
    // The layer is already gone; the tools are visible again either way.
  }
}

/**
 * Deny one tool call from the Lead, or return undefined to leave it allowed.
 * @param {unknown} execution
 * @returns {string | undefined}
 */
export function leadToolDenial(execution) {
  if (isLeadExecution(execution) === false) return undefined
  if (isLeadRoot(execution?.agent) === false) return undefined
  const name = typeof execution?.name === 'string' ? execution.name : ''
  if (name === '') return undefined
  if (name === LEAD_PTC_ENTRY_TOOL) {
    // A model-direct call is the program entry. A call nested under an
    // enclosing execution is not a second entry and has no tool binding.
    return execution?.parent === undefined
      ? undefined
      : `"${name}" is the Lead's PTC program entry; a program calls the tools it exposes, not the entry.`
  }
  if (LEAD_DENIED_SUBAGENT_TOOLS.has(name)) {
    return `the Lead does not delegate through temporary subagents: "${name}" bypasses the named roster and its role route. Dispatch the work with research_worklog and spawn_teammate_with_model; a member may use one scoped subagent layer, but the Lead may not.`
  }
  if (LEAD_DENIED_TOOLS.includes(name)) {
    return `the Lead does not write files or run commands: "${name}" belongs to the teammate that owns the step. Dispatch it with research_worklog and spawn_teammate_with_model; a retry with another write tool is refused too.`
  }
  const denied = LEAD_DENIED_OPS[name]
  if (denied === undefined) return undefined
  const op = typeof execution?.args?.op === 'string' ? execution.args.op : ''
  if (denied.has(op) === false) return undefined
  const owner = OWNER_HINT[name] ?? 'the owning role'
  return `"${name}" op="${op}" is ${owner} work; the Lead may read or list it but not write it. Dispatch the step to ${owner} and let that teammate record the result.`
}

/**
 * Install the guard for the whole preset scope. The guard is monotonic:
 * returning a reason denies the call, and no later listener can undo it.
 * @param {import('@deepseek-ai/cordis').Context} ctx
 * @returns {() => void}
 */
export function installLeadGate(ctx) {
  if (typeof ctx?.tools?.guard !== 'function') return () => {}
  return ctx.tools.guard((execution) => {
    const denial = leadToolDenial(execution)
    // An already-open Lead session may start with the tools still visible.
    // The first denied attempt is the point at which its tool view can be
    // narrowed for the rest of the session.
    if (denial !== undefined) restrictLeadTools(execution?.agent)
    return denial
  })
}
