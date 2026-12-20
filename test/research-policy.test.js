import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { corePrompt } from '../plugin/prompt.js'

const core = corePrompt()
const brief = role => readFileSync(new URL(`../prompt/roles/${role}.md`, import.meta.url), 'utf8')
const lead = brief('lead')
const runner = brief('runner')

test('estimates cannot authorize timeouts, and checking a proposed stop differs from recording an exit', () => {
  assert.doesNotMatch(core, /Close and report on budget exhaustion, two repeats of the same failure or a stalled metric/)
  assert.match(core, /budgetSource=estimate.*ETA.*never.*timeout/i)
  assert.match(core, /user.*environment.*budgetEvidence/)
  assert.match(core, /hardLimitSeconds.*elapsed/)
  assert.match(runner, /before.*stop.*op=check_stop.*stopKind.*reason.*evidence/i)
  assert.match(runner, /denied.*keep.*running/i)
  assert.match(runner, /already stopped.*op=finish.*stopped/i)
  assert.match(brief('builder'), /never.*timeout.*estimate/i)
})

test('the project contract follows user corrections through design and review', () => {
  assert.match(lead, /research_experiment op=policy.*objective.*constraints.*resource.*queueDepth/)
  assert.match(lead, /correction.*queued/i)
  assert.match(core, /single.model.*ensemble/i)
  assert.match(brief('designer'), /selection.*split.*test/i)
  assert.match(brief('reviewer'), /model kind.*split/i)
})

test('ready depth excludes active runs and mechanical checks need no reviewer round trip', () => {
  assert.match(lead, /pipeline\.resources.*ready.*gap.*next.*dispatch/)
  assert.match(lead, /queueDepth.*not.started.*excluding.*running/i)
  assert.match(core, /resource.*priority.*dependsOn/)
  assert.match(runner, /op=prepare.*owner.*eta.*blocker/)
  assert.match(runner, /codeReady.*configReady.*launcherReady.*reviewReady/)
  assert.match(runner, /reviewReady.*no scientific review.*without waiting/i)
  assert.match(runner, /exclusive.*resource/i)
  assert.match(runner, /op=check_start.*before.*launch/i)
  assert.match(runner, /running.*only.*eta.*owner/i)
})

test('the Lead answers before waiting and separates scientific output from activity', () => {
  assert.doesNotMatch(lead, /Use `wait_agent` only for a short dependency wait/)
  assert.match(lead, /answer.*before.*wait/i)
  assert.match(lead, /runner.*monitor.*do not poll/i)
  assert.match(core, /candidate.*stage.*modelKind/)
  assert.match(core, /distinct candidates.*fit.*score/i)
})
