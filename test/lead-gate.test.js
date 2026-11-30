/**
 * The Lead execution gate: the root Agent may read and orchestrate, but it
 * cannot write project files, run commands, or drive a specialist record.
 * A teammate (origin=subagent) keeps its tools.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

const gate = await import('../plugin/lead-gate.js')

function root(name, args = {}) {
  return {
    name,
    args,
    agent: { id: 'lead-1', session: { header: { origin: 'startup', agentPreset: 'research-team' } } }
  }
}

function worker(name, args = {}) {
  return {
    name,
    args,
    agent: { id: 'builder-1', session: { header: { origin: 'subagent', agentPreset: 'research-team' } } }
  }
}

function creationRoot(name, args = {}) {
  return {
    name,
    args,
    agent: { id: 'creation-1', session: { header: { origin: 'startup', agentPreset: 'creation' } } }
  }
}

test('the Lead loses the direct file and command tools', () => {
  for (const name of ['write', 'edit', 'apply_patch', 'bash', 'pwsh', 'terminal_send', 'remote_ssh_exec', 'job_kill']) {
    assert.match(gate.leadToolDenial(root(name)), /does not write files or run commands/)
  }
  for (const name of ['subagent', 'subagent_fork']) {
    assert.match(gate.leadToolDenial(root(name)), /does not delegate through temporary subagents/)
  }
  assert.equal(gate.leadToolDenial(root('read')), undefined)
  assert.equal(gate.leadToolDenial(root('research_workspace_init')), undefined)
  assert.equal(gate.leadToolDenial(root('research_architecture', { op: 'save' })), undefined)
})

test('a creation-mode root keeps its tools and is not restricted', () => {
  for (const name of ['write', 'edit', 'bash']) {
    assert.equal(gate.leadToolDenial(creationRoot(name)), undefined)
  }
  assert.equal(gate.leadToolDenial(creationRoot('read')), undefined)
  assert.equal(gate.RESEARCH_PRESET_ID, 'research-team')

  const calls = []
  const agent = {
    session: { header: { origin: 'startup', agentPreset: 'creation' } },
    ctx: { tools: { restrict(definition) { calls.push(definition) } } }
  }
  assert.equal(gate.isLeadRoot(agent), false)
  gate.restrictLeadTools(agent)
  assert.equal(calls.length, 0)

  const execution = { name: 'write', args: {}, agent }
  let guard
  gate.installLeadGate({ tools: { guard(predicate) { guard = predicate; return () => {} } } })
  assert.equal(guard(execution), undefined)
  assert.equal(calls.length, 0)
})

test('marking a root gates it and unmarking releases it', () => {
  const calls = []
  const agent = {
    session: { header: { origin: 'startup', agentPreset: 'creation' } },
    ctx: { tools: { restrict(definition) { calls.push(definition) } } }
  }
  const execution = (name) => ({ name, args: {}, agent })

  assert.equal(gate.isLeadRoot(agent), false)
  assert.equal(gate.leadToolDenial(execution('write')), undefined)

  gate.markLeadRoot(agent)
  assert.equal(gate.isLeadRoot(agent), true)
  assert.match(gate.leadToolDenial(execution('write')), /does not write files or run commands/)
  gate.restrictLeadTools(agent)
  assert.equal(calls.length, 1)

  gate.unmarkLeadRoot(agent)
  assert.equal(gate.isLeadRoot(agent), false)
  assert.equal(gate.leadToolDenial(execution('write')), undefined)
  gate.restrictLeadTools(agent)
  assert.equal(calls.length, 1)
})

test('an explicit unmark overrides a creation-time research header', () => {
  const agent = {
    session: { header: { origin: 'startup', agentPreset: 'research-team' } }
  }
  const execution = { name: 'write', args: {}, agent }

  assert.equal(gate.isLeadRoot(agent), true)
  assert.match(gate.leadToolDenial(execution), /does not write files or run commands/)
  gate.unmarkLeadRoot(agent)
  assert.equal(gate.isLeadRoot(agent), false)
  assert.equal(gate.leadToolDenial(execution), undefined)

  gate.markLeadRoot(agent)
  assert.equal(gate.isLeadRoot(agent), true)
})

test('run_code is allowed only as the PTC program entry', () => {
  assert.equal(
    gate.leadToolDenial(root('run_code', { code: 'return tools.read()', description: 'read the ledger' })),
    undefined
  )
  const nested = {
    ...root('run_code', { code: 'return 1', description: 'nested program' }),
    parent: 'opaque-program-token'
  }
  assert.match(gate.leadToolDenial(nested), /PTC program entry/)
})

test('allowed Lead tools stay reachable through the PTC entry', () => {
  for (const name of ['research_worklog', 'research_state', 'spawn_teammate_with_model', 'send_message', 'read']) {
    assert.equal(gate.leadToolDenial(root(name)), undefined)
  }
})

test('tools called inside a PTC program are still gated', () => {
  for (const name of ['write', 'edit', 'apply_patch', 'bash', 'pwsh', 'terminal_send', 'ops_write_file', 'remote_ssh_exec']) {
    assert.match(
      gate.leadToolDenial({ ...root(name), parent: 'opaque-program-token' }),
      /does not write files or run commands/
    )
  }
  assert.match(
    gate.leadToolDenial({ ...root('research_zotero', { op: 'create' }), parent: 'opaque-program-token' }),
    /researcher work/
  )
})

test('a teammate keeps the tools the Lead loses', () => {
  for (const name of ['write', 'edit', 'bash', 'pwsh', 'run_code', 'subagent', 'subagent_fork']) {
    assert.equal(gate.leadToolDenial(worker(name)), undefined)
  }
})

test('the Lead may read specialist records but not write them', () => {
  const cases = [
    ['research_experiment', 'start', 'runner'],
    ['research_literature', 'add', 'researcher'],
    ['research_zotero', 'create', 'researcher'],
    ['research_design', 'save', 'designer'],
    ['research_evidence', 'append', 'researcher']
  ]
  for (const [name, op, owner] of cases) {
    assert.match(gate.leadToolDenial(root(name, { op })), new RegExp(`${owner} work`))
  }
  assert.equal(gate.leadToolDenial(root('research_experiment', { op: 'list' })), undefined)
  assert.equal(gate.leadToolDenial(root('research_literature', { op: 'list' })), undefined)
  assert.equal(gate.leadToolDenial(root('research_zotero', { op: 'search' })), undefined)
  assert.equal(gate.leadToolDenial(root('research_design', { op: 'get' })), undefined)
  assert.equal(gate.leadToolDenial(root('research_evidence', { op: 'list' })), undefined)
})

test('restrictLeadTools removes the tools from a root agent and leaves a teammate alone', () => {
  const calls = []
  const lead = {
    session: { header: { origin: 'startup', agentPreset: 'research-team' } },
    ctx: { tools: { restrict(definition) { calls.push(definition) } } }
  }
  gate.restrictLeadTools(lead)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0].deny, gate.LEAD_RESTRICTED_TOOLS)
  assert.equal(gate.LEAD_DENIED_TOOLS.includes('run_code'), false)
  assert.equal(gate.LEAD_RESTRICTED_TOOLS.includes('run_code'), false)
  assert.equal(gate.LEAD_RESTRICTED_TOOLS.includes('write'), true)
  assert.equal(gate.LEAD_RESTRICTED_TOOLS.includes('subagent'), true)
  assert.equal(gate.LEAD_RESTRICTED_TOOLS.includes('subagent_fork'), true)

  const teammate = {
    session: { header: { origin: 'subagent', agentPreset: 'research-team' } },
    ctx: { tools: { restrict(definition) { calls.push(definition) } } }
  }
  gate.restrictLeadTools(teammate)
  assert.equal(calls.length, 1)
})

test('a host without restrict still has the guard', () => {
  const lead = { session: { header: { origin: 'startup', agentPreset: 'research-team' } }, ctx: {} }
  assert.equal(gate.restrictLeadTools(lead), undefined)
  const restricted = []
  const execution = {
    name: 'write',
    agent: {
      session: { header: { origin: 'startup', agentPreset: 'research-team' } },
      ctx: { tools: { restrict(definition) { restricted.push(definition) } } }
    }
  }
  const ctx = {
    tools: {
      guard(predicate) {
        assert.match(predicate(execution), /does not write/)
        return () => {}
      }
    }
  }
  gate.installLeadGate(ctx)
  assert.equal(restricted.length, 1)
})

test('the guard allows the PTC entry without narrowing the tool view', () => {
  const restricted = []
  const execution = {
    name: 'run_code',
    args: { code: '', description: 'run the program' },
    agent: {
      session: { header: { origin: 'startup', agentPreset: 'research-team' } },
      ctx: { tools: { restrict(definition) { restricted.push(definition) } } }
    }
  }
  const ctx = {
    tools: {
      guard(predicate) {
        assert.equal(predicate(execution), undefined)
        return () => {}
      }
    }
  }
  gate.installLeadGate(ctx)
  assert.equal(restricted.length, 0)
})

test('restricting is idempotent and leaving the preset hands the tools back', () => {
  const calls = []
  const released = []
  const agent = {
    session: { header: { origin: 'startup', agentPreset: 'research-team' } },
    ctx: {
      tools: {
        restrict(definition) {
          calls.push(definition)
          return () => { released.push(definition) }
        }
      }
    }
  }
  gate.restrictLeadTools(agent)
  gate.restrictLeadTools(agent)
  assert.equal(calls.length, 1, 'a second restrict call must not stack another layer')

  gate.unmarkLeadRoot(agent)
  assert.equal(released.length, 1, 'unmarking must dispose the restriction layer')
  assert.equal(gate.isLeadRoot(agent), false)
  gate.restrictLeadTools(agent)
  assert.equal(calls.length, 1, 'an unmarked root is not restricted again')
})

test('the live preset beats the creation-time header', () => {
  const agent = {
    session: { header: { origin: 'startup', agentPreset: 'research-team' } },
    ctx: {}
  }
  const execution = { name: 'write', args: {}, agent }

  gate.setLeadPresetReader(() => 'creation')
  assert.equal(gate.isLeadRoot(agent), false)
  assert.equal(gate.leadToolDenial(execution), undefined)
  gate.markLeadRoot(agent)
  assert.equal(gate.isLeadRoot(agent), false, 'a stale mark must not beat the live composition')
  gate.unmarkLeadRoot(agent)

  gate.setLeadPresetReader(() => 'research-team')
  assert.equal(gate.isLeadRoot(agent), true)
  assert.match(gate.leadToolDenial(execution), /does not write files or run commands/)

  gate.setLeadPresetReader(() => undefined)
  const fresh = { session: { header: { origin: 'startup', agentPreset: 'research-team' } }, ctx: {} }
  assert.equal(gate.isLeadRoot(fresh), true, 'the header answers when the registry cannot')
  gate.setLeadPresetReader(undefined)
})
