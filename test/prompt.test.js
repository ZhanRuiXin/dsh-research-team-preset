/**
 * The preset persona: one shared core for the Lead and every teammate, plus a
 * per-agent role section. The role briefs are also user-invocable skills, but
 * the model must not load them: the injected section is what makes the
 * assignment independent of a first-turn skill load.
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const prompt = await import('../plugin/prompt.js')
const { clearRoles, rememberRole } = await import('../plugin/role-context.js')

test('the persona is the shared core with no role duties baked in', () => {
  const core = prompt.corePrompt()
  assert.match(core, /^You are running in Research Team Mode/)
  assert.doesNotMatch(core, /You are the Team Lead/)
  assert.doesNotMatch(core, /You are the advisor/)
  assert.match(core, /## Coordination ledger/)
  assert.match(core, /## Experiment admission/)
  assert.doesNotMatch(core, /research-role-/)
  assert.match(core, /role brief is injected/)
  assert.match(core, /candidate research ideas/)
  assert.match(core, /fresh scoped subagent with a review packet/)
  assert.match(core, /delegation-depth refusal falls back/)
  assert.match(core, /never launch desktop Word, Excel or PowerPoint/)
  // The budget moved from 21,000 to 22,500 when the External collaborators
  // section joined the core: a whole second tool surface could not be
  // documented by trimming. Every further addition trims instead.
  assert.ok(core.length > 15000 && core.length < 22500, `core is ${core.length} chars; the shared prompt budget is 22,500`)
  assert.doesNotMatch(core, /todo_write|TodoWrite|todo list/i)
})

test('the reviewer can run a fresh final review and fall back at the depth limit', () => {
  const reviewer = readFileSync(new URL('../prompt/roles/reviewer.md', import.meta.url), 'utf8')
  assert.match(reviewer, /## Final independent review/)
  assert.match(reviewer, /one scoped `subagent` with a fresh context/)
  assert.match(reviewer, /self-contained review packet/)
  assert.match(reviewer, /advisory, not another gate/)
  assert.match(reviewer, /already at its delegation depth/)
  assert.match(reviewer, /review the item yourself/)
  assert.match(reviewer, /plus `subagent` for one fresh final-review child/)
})

test('the plan-mode section carries no TodoWrite instruction', () => {
  const patch = readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')
  assert.doesNotMatch(patch, /todo_write|TodoWrite|todo list/i)
})

test('the row exposes no role-specific persona API', () => {
  assert.equal(prompt.personaFor, undefined)
  assert.equal(prompt.rolePrompt, undefined)
  assert.equal(prompt.ROLES, undefined)
})

test('apply registers the core prefix, an empty suffix and the role section', () => {
  const sections = []
  const ctx = {
    effect(fn) {
      fn()
    },
    systemPrompt: {
      getSectionOrder(name) {
        if (name === 'DEPLOYMENT_PERSONA_PREFIX') return 10
        if (name === 'DEPLOYMENT_PERSONA_SUFFIX') return 11
        assert.fail('unexpected section order name: ' + name)
      },
      section(definition) {
        sections.push(definition)
        return () => {}
      }
    }
  }
  prompt.apply(ctx)
  const prefix = sections.find(section => section.name === prompt.PERSONA_PREFIX_SECTION)
  const suffix = sections.find(section => section.name === 'deployment:persona-suffix')
  const role = sections.find(section => section.name === prompt.ROLE_SECTION)
  assert.ok(prefix, 'the prefix section is registered')
  assert.ok(suffix, 'the empty suffix lands after the deployment persona')
  assert.ok(role, 'the role section is registered')
  assert.equal(prefix.order, 10)
  assert.equal(prefix.interpolate, false)
  assert.equal(prefix.text, prompt.corePrompt())
  assert.equal(suffix.order, 11)
  assert.equal(suffix.text, '')
  assert.equal(role.order, 12)
})

test('the role section injects the research Lead but not a creation-mode root', () => {
  const sections = []
  const ctx = {
    effect(fn) { fn() },
    systemPrompt: {
      getSectionOrder(name) {
        if (name === 'DEPLOYMENT_PERSONA_PREFIX') return 10
        if (name === 'DEPLOYMENT_PERSONA_SUFFIX') return 11
        assert.fail('unexpected section order name: ' + name)
      },
      section(definition) {
        sections.push(definition)
        return () => {}
      }
    }
  }
  prompt.apply(ctx)
  const role = sections.find(section => section.name === prompt.ROLE_SECTION)
  const researchRoot = {
    id: 'lead-1',
    session: { header: { origin: 'startup', agentPreset: 'research-team' } }
  }
  const creationRoot = {
    id: 'creation-1',
    session: { header: { origin: 'startup', agentPreset: 'creation' } }
  }
  const leadBrief = role.text({ agent: researchRoot })
  assert.match(leadBrief, /^You are the Team Lead/)
  assert.match(leadBrief, /do not use subagent or subagent_fork for research work/)
  assert.doesNotMatch(leadBrief, /one-shot delegation without a role belongs/)
  assert.equal(role.text({ agent: creationRoot }), '')
  assert.equal(role.text({}), '')

  const builder = { id: 'builder-1', session: { header: { origin: 'subagent' } } }
  rememberRole(builder, 'builder')
  assert.match(role.text({ agent: builder }), /^You are the builder/)

  const advisor = { id: 'advisor-1', session: { header: { origin: 'subagent' } } }
  rememberRole(advisor, 'advisor')
  const advisorBrief = role.text({ agent: advisor })
  assert.match(advisorBrief, /^You are the advisor/)
  assert.match(advisorBrief, /## Generating ideas/)
  assert.match(advisorBrief, /ranked portfolio/)

  const reviewer = { id: 'reviewer-1', session: { header: { origin: 'subagent' } } }
  rememberRole(reviewer, 'reviewer')
  const reviewerBrief = role.text({ agent: reviewer })
  assert.match(reviewerBrief, /^You are the reviewer/)
  assert.match(reviewerBrief, /## Final independent review/)
  clearRoles()
})

test('the shared prompt carries the delivery naming rule', () => {
  const core = prompt.corePrompt()
  assert.match(core, /## Deliverables/)
  assert.match(core, /`001-<slug>`/)
  assert.match(core, /docs\/reports\/INDEX\.md/)
  assert.match(core, /docs\/design\/<design-id>\.md/)
  assert.match(core, /NN-<slug>\.tex/)
  assert.match(core, /docs\/figures\/fig-<slug>\.<ext>/)
  assert.match(core, /Numbering is for a series/)
  assert.match(core, /one canonical file per deliverable/i)
  assert.match(core, /deliverables/i)
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  assert.match(lead, /note, progress, update, claim, gate, plan, decision-mode/)
  assert.match(lead, /research_migrate/)
})

test('the Lead keeps the Research panel title current', () => {
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  assert.match(lead, /The plan's `objective` is the one-line title at the top of the Research panel/)
  assert.match(lead, /`research_worklog op=plan`/)

  const plugin = readFileSync(new URL('../plugin/index.js', import.meta.url), 'utf8')
  assert.match(plugin, /it is the one-line title at the top of the Research panel/)
  assert.match(plugin, /objective is the one-line title at the top of the Research panel/)
})
