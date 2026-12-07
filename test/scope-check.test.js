/**
 * `research_scope_check` is the handoff gate for the role write envelope: a
 * change outside the owning role's scope fails the check, so it cannot ride
 * into review unnoticed. These tests cover the envelope table directly; the
 * tool only adds the git diff around it.
 */

import assert from 'node:assert/strict'
import test from 'node:test'

const { apply, checkScope, docsNamingIssues, WRITE_ENVELOPES } = await import('../plugin/index.js')

test('a builder change inside src/configs/tests passes', () => {
  const value = checkScope('builder', ['src/model.py', 'configs/pilot.yaml', 'tests/test_model.py'])
  assert.equal(value.ok, true)
  assert.deepEqual(value.violations, [])
  assert.equal(value.allowed.length, 3)
})

test('a change outside the envelope fails and names the file', () => {
  const value = checkScope('builder', ['src/model.py', 'paper/main.tex'])
  assert.equal(value.ok, false)
  assert.deepEqual(value.violations, ['paper/main.tex'])
  assert.deepEqual(value.allowed, ['src/model.py'])
})

test('advisor and reviewer have no write scope at all', () => {
  for (const role of ['advisor', 'reviewer']) {
    const value = checkScope(role, ['notes/idea.md'])
    assert.equal(value.ok, false)
    assert.deepEqual(value.violations, ['notes/idea.md'])
    assert.deepEqual(value.envelope, [])
  }
})

test('the Lead has an open scope (its tool gate is separate)', () => {
  const value = checkScope('lead', ['anything/at/all.txt'])
  assert.equal(value.ok, true)
  assert.equal(value.envelope, null)
})

test('a project can replace the envelope table', () => {
  const value = checkScope('builder', ['experiments/pilot.py'], { builder: ['experiments/'] })
  assert.equal(value.ok, true)
})

test('an unknown role is an error, not a pass', () => {
  const value = checkScope('probe', ['src/model.py'])
  assert.match(value.error, /unknown role "probe"/)
  assert.match(value.error, /expected one of/)
})

test('the default table keeps every standard role', () => {
  assert.deepEqual(
    Object.keys(WRITE_ENVELOPES).sort(),
    ['advisor', 'builder', 'data', 'designer', 'lead', 'researcher', 'reviewer', 'runner', 'writer']
  )
})

test('user deliverables live under docs/ for data, designer and writer', () => {
  assert.equal(checkScope('data', ['data/raw.csv', 'reports/source-audit.md', 'docs/reports/001-baseline/README.md']).ok, true)
  assert.equal(checkScope('designer', ['docs/design/anchor.md', '.research/designs/anchor.json']).ok, true)
  assert.equal(checkScope('writer', ['docs/paper/main.tex', 'docs/figures/fig1.tex', 'paper/main.tex']).ok, true)
  // The pre-0.4 internal locations are no longer inside a role envelope.
  const researcher = checkScope('researcher', ['docs/evidence.md'])
  assert.equal(researcher.ok, false)
  assert.deepEqual(researcher.violations, ['docs/evidence.md'])
})

test('tool-written ledger state never fails a handoff', () => {
  const value = checkScope('researcher', [
    'literature/notes.md',
    '.research/worklog/plan.json',
    '.research/worklog/items/t-1.json',
    '.research/worklog/PROGRESS.md',
    '.research/decisions.jsonl',
    '.research/evidence.jsonl',
    '.research/schema.json',
    '.research/migration-report.json'
  ])
  assert.equal(value.ok, true)
  assert.deepEqual(value.allowed, ['literature/notes.md'])
})

test('the plugin registers research_scope_check and reports a failing handoff', async () => {
  const tools = {}
  const ctx = {
    systemPrompt: {
      section() {
        return () => {}
      }
    },
    tools: {
      register(definition) {
        tools[definition.name] = definition
        return () => {}
      }
    },
    workspaceRegistry: {
      async resolveByPath() {
        return undefined
      }
    },
    agents: {
      get() {
        return undefined
      }
    },
    webServer: {
      register() {
        return () => {}
      }
    }
  }
  apply(ctx)
  const tool = tools.research_scope_check
  assert.ok(tool, 'research_scope_check is registered')

  const value = await tool.execute(
    { role: 'builder', paths: ['src/model.py', 'paper/main.tex'] },
    { agent: { session: { header: { cwd: process.cwd() } } } }
  )
  assert.equal(value.ok, false)
  assert.deepEqual(value.violations, ['paper/main.tex'])

  const rendered = tool.output.render({}, value)
  assert.match(rendered[0].text, /Scope check for builder: FAIL/)
  assert.match(rendered[0].text, /outside envelope: paper\/main\.tex/)
})

test('docs naming warnings follow the series, design, paper and figure rules', () => {
  const ids = ['seg-pilot']
  const clean = docsNamingIssues(
    [
      'docs/reports/001-baseline/report.md',
      'docs/reports/INDEX.md',
      'docs/design/seg-pilot.md',
      'docs/paper/main.tex',
      'docs/paper/01-introduction.tex',
      'docs/paper/main.pdf',
      'docs/figures/fig-lead-flow.pdf'
    ],
    ids
  )
  assert.deepEqual(clean, [])

  const numbered = docsNamingIssues(['docs/reports/7-baseline/report.md'], ids)
  assert.equal(numbered.length, 1)
  assert.match(numbered[0], /001-<slug>/)

  const renamed = docsNamingIssues(['docs/reports/001-baseline/Baseline Report.md'], ids)
  assert.equal(renamed.length, 1)
  assert.match(renamed[0], /lowercase ASCII slug/)

  const stray = docsNamingIssues(['docs/design/v2-pilot.md'], ids)
  assert.equal(stray.length, 1)
  assert.match(stray[0], /no design record/)

  const nested = docsNamingIssues(['docs/design/seg-pilot/notes.md'], ids)
  assert.equal(nested.length, 1)
  assert.match(nested[0], /not a subdirectory/)

  const sections = docsNamingIssues(['docs/paper/intro.tex'], ids)
  assert.equal(sections.length, 1)
  assert.match(sections[0], /NN-<slug>\.tex/)

  const figure = docsNamingIssues(['docs/figures/lead-flow.png'], ids)
  assert.equal(figure.length, 1)
  assert.match(figure[0], /fig-<slug>\.<ext>/)

  // A project with no design records yet must not be told every design file is
  // stray: the id check only runs when the store answers.
  assert.deepEqual(docsNamingIssues(['docs/design/seg-pilot.md'], []), [])
  // Warned, never refused: the envelope still decides ownership.
  assert.equal(checkScope('designer', ['docs/design/v2-pilot.md']).ok, true)
})

