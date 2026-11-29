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
 */

/** Tools a root agent may never call directly: they produce files, commands or jobs. */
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
  'job_kill'
])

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
  if (isWorkerAgent(agent)) return
  const restrict = agent?.ctx?.tools?.restrict
  if (typeof restrict !== 'function') return
  try {
    restrict.call(agent.ctx.tools, { deny: LEAD_RESTRICTED_TOOLS })
  } catch {
    // A host without tool restriction still has the guard below.
  }
}

/**
 * Deny one tool call from the Lead, or return undefined to leave it allowed.
 * @param {unknown} execution
 * @returns {string | undefined}
 */
export function leadToolDenial(execution) {
  if (isLeadExecution(execution) === false) return undefined
  const name = typeof execution?.name === 'string' ? execution.name : ''
  if (name === '') return undefined
  if (name === LEAD_PTC_ENTRY_TOOL) {
    // A model-direct call is the program entry. A call nested under an
    // enclosing execution is not a second entry and has no tool binding.
    return execution?.parent === undefined
      ? undefined
      : `"${name}" is the Lead's PTC program entry; a program calls the tools it exposes, not the entry.`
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
