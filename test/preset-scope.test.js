/**
 * Which preset a session runs: a research root receives the Lead brief and
 * Team collaboration, while a creation-mode root, a session switched to another
 * preset, and a teammate are all outside it. The identity is read from the
 * live agent-preset composition first, then the committed selection, then the
 * creation-time header.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

const scope = await import('../plugin/preset-scope.js')

function root(preset = 'research-team') {
  return {
    session: { header: { origin: 'startup', agentPreset: preset } },
    ctx: {}
  }
}

test('the preset id and the root/worker split', () => {
  assert.equal(scope.RESEARCH_PRESET_ID, 'research-team')
  assert.equal(scope.isResearchRoot(root()), true)
  assert.equal(scope.isResearchRoot(root('creation')), false)
  assert.equal(scope.isResearchRoot({ session: { header: { origin: 'subagent', agentPreset: 'research-team' } } }), false)
  assert.equal(scope.isResearchRoot(undefined), false)
  assert.equal(scope.isWorkerAgent({ session: { header: { origin: 'subagent' } } }), true)
  assert.equal(scope.isWorkerAgent(root()), false)
})

test('marking a root keeps it in the preset and unmarking releases it', () => {
  const agent = root('creation')
  assert.equal(scope.isResearchRoot(agent), false)
  scope.markResearchRoot(agent)
  assert.equal(scope.isResearchRoot(agent), true)
  scope.unmarkResearchRoot(agent)
  assert.equal(scope.isResearchRoot(agent), false)
})

test('an explicit unmark overrides a creation-time research header', () => {
  const agent = root()
  assert.equal(scope.isResearchRoot(agent), true)
  scope.unmarkResearchRoot(agent)
  assert.equal(scope.isResearchRoot(agent), false)
})

test('marking never applies to a teammate', () => {
  const worker = { session: { header: { origin: 'subagent', agentPreset: 'creation' } }, ctx: {} }
  scope.markResearchRoot(worker)
  assert.equal(scope.isResearchRoot(worker), false)
})

test('the live preset beats a stale mark and the creation-time header', () => {
  const agent = root()
  scope.setPresetReader(() => 'creation')
  assert.equal(scope.isResearchRoot(agent), false)
  scope.markResearchRoot(agent)
  assert.equal(scope.isResearchRoot(agent), false, 'a stale mark must not beat the live composition')

  scope.setPresetReader(() => 'research-team')
  assert.equal(scope.isResearchRoot(agent), true)

  scope.setPresetReader(() => undefined)
  const fresh = root()
  assert.equal(scope.isResearchRoot(fresh), true, 'the header answers when the registry cannot')
  scope.setPresetReader(undefined)
})

test('a reader that throws falls back to the mark and the header', () => {
  const agent = root()
  scope.setPresetReader(() => { throw new Error('registry unavailable') })
  assert.equal(scope.isResearchRoot(agent), true)
  scope.setPresetReader(undefined)
})
