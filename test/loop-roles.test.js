import assert from 'node:assert/strict'
import test from 'node:test'
import { corePrompt } from '../plugin/prompt.js'
import { roleBrief } from '../plugin/roles.js'

const core = corePrompt()
const runner = roleBrief('runner')

test('members route verified changes directly without echoing a wake-up', () => {
  assert.match(core, /verified change.*`send_message`.*downstream.*alias.*Lead/i)
  assert.match(core, /item or run id.*evidence.*next action/i)
  assert.match(core, /once per recipient.*duplicate.*acknowledg/i)
  assert.match(core, /delivery fails.*Lead.*reassign/i)
})

test('a handoff neither assigns work nor overrides a pause', () => {
  assert.match(core, /handoff is not an assignment or approval/i)
  assert.match(core, /already assigned.*authorized.*prerequisites/i)
  assert.match(core, /pause or stop.*no.*successor.*resume/i)
})

test('each role names the evidence and its immediate consumer', () => {
  const routes = {
    advisor: /requester and Lead.*recommendation/i,
    researcher: /requesting member and Lead.*locator/i,
    data: /builder and designer.*validated sample/i,
    designer: /builder.*design revision.*invalidates/i,
    builder: /runner.*reviewer.*claim-critical/i,
    reviewer: /verdict.*owner and Lead.*runner/i,
    writer: /reviewer and Lead.*draft path/i,
    runner: /designer.*reviewer.*verified results/i
  }
  for (const [role, route] of Object.entries(routes)) assert.match(roleBrief(role), route, role)
})

test('runner verifies a return path before yielding and retains ownership until takeover', () => {
  assert.match(runner, /before yielding.*completion notification.*job.*wake/i)
  assert.match(runner, /named monitor.*accepted.*report.*Lead/i)
  assert.match(runner, /neither.*keep monitoring.*Lead/i)
  assert.match(runner, /lost.*notification.*liveness.*artifacts/i)
  assert.match(runner, /pause.*no new launches.*check_stop/i)
})
