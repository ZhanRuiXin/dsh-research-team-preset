/**
 * Per-agent role identity for the preset prompt row.
 *
 * `spawn_teammate_with_model` knows which role it creates. This module records
 * that role for the created agent so `plugin/prompt.js` can inject the brief
 * from `prompt/roles/<role>.md` directly, instead of asking the model to load a
 * skill on its first turn.
 */

import { ROLES } from './roles.js'

const sessionRoles = new Map()
const agentRoles = new WeakMap()
const MAX_SESSIONS = 256

function setSessionRole(sessionId, role) {
  sessionRoles.set(sessionId, role)
  if (sessionRoles.size > MAX_SESSIONS) {
    const oldest = sessionRoles.keys().next().value
    if (oldest !== undefined) sessionRoles.delete(oldest)
  }
}

/**
 * Remember the role of a session or a live agent.
 * @param {string | object} target session id or agent object
 * @param {string} role one of `ROLES`
 */
export function rememberRole(target, role) {
  if (!ROLES.includes(role)) return
  if (typeof target === 'string') {
    if (target !== '') setSessionRole(target, role)
    return
  }
  if (target === null || typeof target !== 'object') return
  agentRoles.set(target, role)
  if (typeof target.id === 'string' && target.id !== '') {
    setSessionRole(target.id, role)
  }
}

/**
 * Resolve the role recorded for an agent, if any.
 * @param {object | undefined} agent
 * @returns {string | undefined}
 */
export function roleOf(agent) {
  if (agent === null || typeof agent !== 'object') return undefined
  const direct = agentRoles.get(agent)
  if (direct !== undefined) return direct
  if (typeof agent.id === 'string') return sessionRoles.get(agent.id)
  return undefined
}

/** Forget every session role; live agent objects remain keyed by their weak map. */
export function clearRoles() {
  sessionRoles.clear()
}
