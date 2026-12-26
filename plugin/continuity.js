import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { readItem, readPlan } from './worklog.js'
import { readPolicy } from './policy.js'
import { ROLE_NAMES } from './settings-store.js'

const modes = ['waiting', 'paused', 'blocked', 'complete']
const holds = new WeakMap()
export const heldMode = session => holds.get(session)?.mode
const text = { type: 'string', minLength: 1, maxLength: 300 }
export const checkpointFields = {
  resumeAuthorized: { type: 'boolean', description: 'Only after a new human instruction explicitly resumes paused work or assigns a new objective.' },
  mode: { type: 'string', enum: modes, description: 'Checkpoint only. Waiting replaces the complete set of expected returns. Otherwise supply reason.' },
  returns: {
    type: 'array', minItems: 1, description: 'One route per outstanding assignment. Receiver is the Lead. Never count registration or a running manifest as a notification.',
    items: {
      type: 'object', additionalProperties: false,
      required: ['item', 'member', 'event', 'next', 'fallback'],
      properties: {
        item: text, member: text, event: text, next: text,
        fallback: { type: 'string', enum: ['lead', ...ROLE_NAMES] },
        job: { ...text, description: 'Runner only: verified completion notification handle returning to this Runner, not a run name or PID.' }
      }
    }
  }
}

function field(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 300) throw new Error('Expected a nonempty checkpoint field of at most 300 characters.')
  return value.trim()
}

// Bind the check to the current live Agent, never to a directory shared by several Leads.
export function continuity(ctx) {
  const pending = new WeakMap()
  const checked = new WeakMap()
  ctx.on?.('agent/inbox/claimed', ({agent,message}) => {
    pending.delete(agent)
    const hold = holds.get(agent.session)
    if (hold && message.source?.kind === 'user') hold.humanInput = true
  })
  ctx.on?.('session/event', (session, event) => {
    if (event.type !== 'turn/end') return
    if (event.data?.reason?.kind === 'aborted' && event.data.reason.reason?.kind === 'user') {
      holds.set(session, {mode:'paused'})
    }
    const agent = ctx.agents.get(session.id)
    if (agent?.session === session) pending.delete(agent)
  })
  ctx.on?.('agent/turn-stopping', ({ agent, turn, signal }) => {
    const state = pending.get(agent)
    if (!state || heldMode(agent.session) || checked.get(agent) === turn || signal?.aborted !== false) return
    try {
      if (ctx.agents.get(agent.id) !== agent || agent.inbox.nextStep.length || agent.inbox.nextTurn.length) return
      const archived = ctx.workspaceRegistry.archivedSessionIds
      if (!Array.isArray(archived) || archived.includes(agent.id)) return
      if (!isDeepStrictEqual(readPlan(state.root), state.plan) || !isDeepStrictEqual(readPolicy(state.root), state.policy)) return
      const lost = state.routes.filter(route => !archived.includes(route.id) && ctx.agents.get(route.id)?.status === 'idle' &&
        isDeepStrictEqual(readItem(state.root, route.item.id), route.item))
      if (!lost.length) return
      // No timers or followups. A canceled turn must never be restarted.
      const details = lost.map(r => `${r.item.id}: ${r.member} idle; fallback ${r.fallback}`).join('; ')
      const text = `Return path lost (${details}). Check incoming results and the checkpoint before yielding. Reassign only unfinished authorized work. Respect pauses, gates and stop conditions; do not duplicate launches.`
      checked.set(agent, turn)
      pending.delete(agent)
      agent.steer(Object.freeze({ id: randomUUID(), role: 'user',
        source: Object.freeze({ kind: 'research-team-loop', form: 'notice', summary: 'Research return path lost' }),
        content: Object.freeze([Object.freeze({ type: 'text', text })]) }))
    } catch (error) {
      ctx.logger?.warn?.(`Research checkpoint unavailable: ${error.message}`)
    }
  })

  return function checkpoint(agent, root, args, members) {
    pending.delete(agent)
    if (!modes.includes(args.mode)) throw new Error('Checkpoint requires waiting, paused, blocked or complete.')
    const result = { op: 'checkpoint', mode: args.mode, receiver: 'lead' }
    const hold = holds.get(agent.session)
    if (args.mode !== 'waiting') {
      if (!hold || hold.mode === 'blocked' || args.mode === 'paused') holds.set(agent.session, {mode:args.mode})
      return { ...result, mode:heldMode(agent.session), reason: field(args.reason) }
    }
    if (hold && hold.mode !== 'blocked' && !(hold.humanInput && args.resumeAuthorized === true)) {
      throw new Error(`Research ${hold.mode}. A new user instruction and resumeAuthorized=true are required.`)
    }
    if (!root || !Array.isArray(args.returns) || !args.returns.length) throw new Error('Waiting requires an owned item and return route.')
    const policy = readPolicy(root)
    if (policy.error) throw new Error(policy.error)
    const routes = args.returns.map(input => {
      const member = members.find(row => row.name === input.member || row.id === input.member)
      const item = readItem(root, field(input.item))
      if (!member || !item || item.owner !== member.role || !['todo','in_progress','in_review'].includes(item.status)) {
        throw new Error('Check the active member, work item owner and open status before yielding.')
      }
      if (!['lead', ...ROLE_NAMES].includes(input.fallback)) throw new Error('Name a fallback role.')
      if (input.job !== undefined && member.role !== 'runner') throw new Error('Only the Runner can attest a job notification.')
      const job = input.job === undefined ? undefined : field(input.job)
      const source = job ? 'reported-job' : ctx.agents.get(member.id)?.status === 'running' ? 'live-member' : 'missing'
      return { item, id: member.id, member: member.name, event: field(input.event), next: field(input.next), fallback: input.fallback, ...(job === undefined ? {} : { job }), source }
    })
    holds.delete(agent.session)
    const live = routes.filter(r => r.source === 'live-member')
    const canYield = routes.some(r => r.source === 'missing') ? false : live.length === routes.length ? true : null
    if (live.length) pending.set(agent, {root, routes:live, plan:readPlan(root), policy})
    return { ...result, canYield, returns: routes.map(({item,...route}) => ({...route,item:item.id})),
      ...(canYield ? {} : { action: canYield === null
        ? 'Unverified job. Verify the Runner receipt, handle and completion delivery on success and failure before yielding, or assign a live monitor.'
        : 'Inspect results or dispatch the missing owner now. Do not wait for an idle member.' }) }
  }
}
