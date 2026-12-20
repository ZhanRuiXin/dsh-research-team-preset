import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { corePrompt } from '../plugin/prompt.js'

const role = name => readFileSync(new URL(`../prompt/roles/${name}.md`, import.meta.url), 'utf8')

test('card owners distinguish structural revisions, independent alternatives and routine tuning', () => {
  const core = corePrompt()
  assert.match(core, /same ID.*computational structure/i, 'revise in place')
  assert.match(core, /new ID.*independent/i, 'keep alternatives distinct')
  assert.match(core, /routine tuning.*no redraw/i, 'do not churn versions')
  assert.match(core, /research_worklog op=update.*architectures/, 'link cards to work')
  assert.match(core, /card owners.*conclusions.*evidence.*`notes`/i, 'keep evidence on the card')
  for (const name of ['designer', 'builder']) {
    const brief = role(name)
    assert.match(brief, /expectedVersion/, name)
    assert.match(brief, /op=save.*op=check/, name)
  }
})

test('formal runs pin card versions and check them before launch', () => {
  const runner = role('runner')
  assert.match(runner, /op=register.*op=prepare.*`architectures`.*array.*IDs.*versions/)
  assert.match(runner, /before `op=check_start`.*versions.*code.*config/i)
  assert.match(runner, /card owners.*evidence/i)
  assert.match(role('designer'), /`architectures`.*IDs/)
})

test('design records link cards until formal retirement and respect shared references', () => {
  const designer = role('designer')
  assert.match(designer, /research_design op=save.*`architectures`.*array/)
  assert.match(designer, /rejected.*closed.*superseded.*auto-archiv/)
  assert.match(designer, /active design.*open item.*unfinished run/)
})

test('the Lead retires rejected and superseded plans without bypassing archive protections', () => {
  const lead = role('lead')
  assert.match(lead, /research_worklog op=update.*status=canceled.*`reason`/)
  assert.match(lead, /`architectures`.*remove.*superseded.*include.*replacement/i)
  assert.match(lead, /acceptance.*cancellation.*auto-archiv/i)
  assert.match(lead, /open item.*unfinished run/i)
  assert.match(lead, /disabled.*manual/i)
  assert.match(lead, /send back.*failed run.*rejection/i)
})
