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
    agent: { id: 'lead-1', session: { header: { origin: 'startup' } } }
  }
}

function worker(name, args = {}) {
  return {
    name,
    args,
    agent: { id: 'builder-1', session: { header: { origin: 'subagent' } } }
  }
}

test('the Lead loses the file and command tools', () => {
  for (const name of ['write', 'edit', 'apply_patch', 'bash', 'pwsh', 'run_code', 'terminal_send', 'remote_ssh_exec', 'job_kill']) {
    assert.match(gate.leadToolDenial(root(name)), /does not write files or run commands/)
  }
  assert.equal(gate.leadToolDenial(root('read')), undefined)
  assert.equal(gate.leadToolDenial(root('research_workspace_init')), undefined)
  assert.equal(gate.leadToolDenial(root('research_architecture', { op: 'save' })), undefined)
})

test('a teammate keeps the tools the Lead loses', () => {
  for (const name of ['write', 'edit', 'bash', 'pwsh', 'run_code']) {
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
    session: { header: { origin: 'startup' } },
    ctx: { tools: { restrict(definition) { calls.push(definition) } } }
  }
  gate.restrictLeadTools(lead)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0].deny, gate.LEAD_RESTRICTED_TOOLS)
  assert.equal(gate.LEAD_DENIED_TOOLS.includes('run_code'), true)
  assert.equal(gate.LEAD_RESTRICTED_TOOLS.includes('run_code'), false)

  const teammate = {
    session: { header: { origin: 'subagent' } },
    ctx: { tools: { restrict(definition) { calls.push(definition) } } }
  }
  gate.restrictLeadTools(teammate)
  assert.equal(calls.length, 1)
})

test('a host without restrict still has the guard', () => {
  const lead = { session: { header: { origin: 'startup' } }, ctx: {} }
  assert.equal(gate.restrictLeadTools(lead), undefined)
  const restricted = []
  const execution = {
    name: 'write',
    agent: {
      session: { header: { origin: 'startup' } },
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
