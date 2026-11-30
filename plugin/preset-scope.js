/**
 * Which preset a session runs (preset-scoped helper).
 *
 * The preset's division of labour is a workflow contract carried by the prompt
 * (`prompt/core.md` and the role briefs), not a runtime tool gate. A root
 * session keeps the tools the host gives it; the Lead delegates writes and
 * commands by protocol, and `research_scope_check` audits the handoff. This
 * module only answers "does this Agent belong to the research-team preset?",
 * for the two behaviours that must stay preset-scoped:
 *
 * - the role brief injected into the system prompt (`plugin/prompt.js` gives a
 *   research root the Lead brief and a teammate its recorded role), and
 * - turning Team collaboration on for a research root (`plugin/index.js`).
 *
 * A creation-mode session keeps its normal tools and receives no brief.
 *
 * The session header records the preset a session was created with and never
 * changes, so a session switched to another preset would still look like a
 * research root. The live composition is the authority: the agent-presets
 * registry reports the generation an Agent runs (`composedPreset`), then the
 * committed selection projection, and only a host without that service falls
 * back to the header.
 */

/** Preset id whose root session is the research Lead. */
export const RESEARCH_PRESET_ID = 'research-team'

/** True when the agent is a teammate rather than the root Lead. */
export function isWorkerAgent(agent) {
  return agent !== null && agent !== undefined && agent?.session?.header?.origin === 'subagent'
}

/**
 * Explicit preset overrides keyed by Agent: true when a session was selected
 * into the preset after creation, false when it switched away. A missing
 * override asks the live preset reader, then falls back to the creation-time
 * preset in the session header.
 */
const RESEARCH_ROOTS = new WeakMap()

/**
 * The live preset reader the host offers. It returns the preset id, `null`
 * when no selection is recorded, or `undefined` when the host cannot answer.
 */
let presetReader

/**
 * Install the function that reads the current preset of an Agent's session.
 * @param {((agent: unknown) => string | null | undefined) | undefined} reader
 */
export function setPresetReader(reader) {
  presetReader = typeof reader === 'function' ? reader : undefined
}

function isTrackableAgent(agent) {
  return agent !== null && typeof agent === 'object'
}

/** Mark a root as running the research preset, even if its header says otherwise. */
export function markResearchRoot(agent) {
  if (isTrackableAgent(agent) === false || isWorkerAgent(agent)) return
  RESEARCH_ROOTS.set(agent, true)
}

/** Release the mark explicitly, overriding a creation-time research header. */
export function unmarkResearchRoot(agent) {
  if (isTrackableAgent(agent) === false) return
  RESEARCH_ROOTS.set(agent, false)
}

/** True when the agent is a root running the research preset. */
export function isResearchRoot(agent) {
  if (isTrackableAgent(agent) === false || isWorkerAgent(agent)) return false
  // The live composition wins: a mark from creation time must not keep a
  // session in the preset after it was recomposed into another one.
  if (presetReader !== undefined) {
    let current
    try {
      current = presetReader(agent)
    } catch {
      current = undefined
    }
    if (typeof current === 'string') return current === RESEARCH_PRESET_ID
  }
  const override = RESEARCH_ROOTS.get(agent)
  if (override !== undefined) return override
  return agent?.session?.header?.agentPreset === RESEARCH_PRESET_ID
}
