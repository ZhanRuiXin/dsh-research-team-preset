import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apply } from '../plugin/index.js'
import { apply as applyTeammates } from '../plugin/modeled-teammates.js'
import { apply as applyLibrary } from '../plugin/library.js'
import { apply as applyLiterature } from '../plugin/literature.js'

// The host types tool output as ContentBlock[]: every tool result is fed to
// dsh-spill-policy and the PTC commit path, which call `content.some(...)`.
// A render that returns a bare string either degrades to an error result or,
// on the PTC path, takes the whole host down with
// "parked.result.content.some is not a function". Keep every registered
// render returning blocks.
function fakeContext(bucket, overrides = {}) {
  return {
    systemPrompt: {
      section: () => () => {},
      context: () => () => {},
      getSectionOrder: () => 10,
      getContextOrder: () => 200
    },
    tools: {
      register(definition) {
        bucket.push(definition)
        return () => {}
      }
    },
    workspaceRegistry: { resolveByPath: async () => undefined, resolve: async () => undefined },
    agents: { get: () => undefined },
    webServer: { register: () => () => {} },
    effect: (run) => {
      try {
        const dispose = run()
        return typeof dispose === 'function' ? dispose : () => {}
      } catch (error) {
        return () => {}
      }
    },
    get: () => undefined,
    inject: (names, register) => register({}),
    skills: { registerProvider: () => {} },
    on: () => () => {},
    sessions: { get: () => undefined },
    logger: { warn: () => {}, info: () => {}, error: () => {} },
    ...overrides
  }
}

function assertBlocks(definition, value) {
  let blocks
  try {
    blocks = definition.output.render({}, value)
  } catch (error) {
    assert.fail(`${definition.name} render threw for ${JSON.stringify(value)}: ${error.message}`)
  }
  assert.ok(Array.isArray(blocks), `${definition.name} render must return an array, got ${typeof blocks}`)
  for (const block of blocks) {
    assert.equal(block.type, 'text', `${definition.name} block type`)
    assert.equal(typeof block.text, 'string', `${definition.name} block text`)
  }
}

test('every preset tool renders content blocks', () => {
  const tools = []
  apply(fakeContext(tools))
  applyTeammates(fakeContext(tools), { enabled: false })
  applyLibrary(fakeContext(tools))
  applyLiterature(fakeContext(tools))
  assert.ok(tools.length >= 12, `expected the preset tools, found ${tools.length}`)
  for (const definition of tools) {
    assert.equal(typeof definition.output?.render, 'function', `${definition.name} declares output.render`)
    assertBlocks(definition, {})
    assertBlocks(definition, { error: 'boom' })
  }
})

test('research_experiment executes and renders blocks', async () => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-render-'))
  const tools = []
  apply(fakeContext(tools))
  const tool = tools.find((entry) => entry.name === 'research_experiment')
  assert.ok(tool, 'research_experiment is registered')
  const value = await tool.execute({ op: 'list' }, { agent: { session: { header: { cwd } } } })
  const blocks = tool.output.render({}, value)
  assert.ok(Array.isArray(blocks))
  assert.equal(blocks[0].type, 'text')
  assert.match(blocks[0].text, /research_experiment/)
})

test('research_experiment list and research_state show the approved queue ahead of finished history', async (t) => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-queue-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const runs = path.join(cwd, 'runs')
  const writeRun = (name, manifest) => {
    fs.mkdirSync(path.join(runs, name), { recursive: true })
    fs.writeFileSync(path.join(runs, name, 'manifest.json'), JSON.stringify(manifest))
  }
  for (let index = 0; index < 45; index += 1) {
    const at = new Date(Date.parse('2026-10-01T00:00:00.000Z') + index * 60 * 1000).toISOString()
    writeRun(`hist-${String(index).padStart(3, '0')}`, { state: 'completed', startedAt: at, finishedAt: at })
  }
  for (let index = 1; index <= 8; index += 1) {
    writeRun(`queue-${index}`, {
      state: 'approved',
      status: 'approved',
      createdAt: new Date(Date.parse('2026-12-20T06:00:00.000Z') + index * 1000).toISOString(),
      approval: { state: 'approved', by: 'user' }
    })
  }
  const tools = []
  apply(fakeContext(tools))
  const experiment = tools.find((entry) => entry.name === 'research_experiment')
  const listed = await experiment.execute({ op: 'list' }, { agent: { session: { header: { cwd } } } })
  assert.equal(listed.runsTotal, 53)
  assert.equal(listed.openRunsTotal, 8)
  assert.equal(listed.finishedRunsTotal, 45)
  assert.equal(listed.finishedRunsShown, 40)
  assert.equal(listed.runs.length, 48)
  assert.equal(listed.runs[0].name, 'queue-1')
  assert.ok(listed.runs.some((run) => run.name === 'queue-8'))
  assert.equal(listed.runs.some((run) => run.name === 'hist-000'), false)
  const listText = experiment.output.render({}, listed)[0].text
  assert.match(listText, /53 run\(s\).*8 open \(0 running, 8 approved not started, 0 awaiting approval, 0 planned\).*45 finished.*40 newest finished shown/)
  assert.match(listText, /- queue-8: approved/)

  const stateTool = tools.find((entry) => entry.name === 'research_state')
  const state = await stateTool.execute({}, { agent: { session: { header: { cwd } } } })
  assert.equal(state.runsTotal, 53)
  assert.equal(state.openRunsTotal, 8)
  assert.equal(state.finishedRunsTotal, 45)
  assert.equal(state.finishedRunsShown, 40)
  assert.ok(state.runs.some((run) => run.name === 'queue-8'))
  const stateText = stateTool.output.render({}, state)[0].text
  assert.match(stateText, /Runs: 53 total — 8 open \(0 running, 8 approved not started, 0 awaiting approval, 0 planned\), 45 finished/)
  assert.match(stateText, /Open experiments .*:\n- queue-1 · approved/)
  assert.match(stateText, /- queue-2 · approved/)
  assert.match(stateText, /- queue-8 · approved/)
})

test('decision mode explains the same authority boundary in the tool and its reply', async (t) => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-mode-'))
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true }))
  const tools = []
  apply(fakeContext(tools))
  const tool = tools.find(entry => entry.name === 'research_worklog')
  const result = await tool.execute({ op: 'decision-mode', blockedMode: 'advisor' }, { agent: { session: { header: { cwd } } } })
  assert.equal(result.mode, 'advisor')
  for (const text of [tool.description, tool.parameters.properties.blockedMode.description, result.message]) {
    assert.match(text, /user-only approvals/)
    assert.doesNotMatch(text, /every new blocker/)
    assert.match(text, /members send options and evidence to the Lead/)
    assert.match(text, /records the decision with research_decision.*research_worklog op=update/s)
    assert.doesNotMatch(text, /next step with research_decision/)
  }
})

test('research_worklog note, progress and get render blocks', async () => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-render-log-'))
  try {
    const tools = []
    apply(fakeContext(tools))
    const tool = tools.find((entry) => entry.name === 'research_worklog')
    assert.ok(tool, 'research_worklog is registered')
    const exec = { agent: { session: { header: { cwd } } } }

    const empty = await tool.execute({ op: 'progress' }, exec)
    assert.deepEqual(empty.progress, [])
    assert.match(tool.output.render({}, empty)[0].text, /No progress entries yet/)

    const noted = await tool.execute({ op: 'note', note: 'read the baseline paper', by: 'researcher' }, exec)
    assert.match(tool.output.render({}, noted)[0].text, /Recorded progress: .*read the baseline paper/)

    const tail = await tool.execute({ op: 'progress', limit: 5 }, exec)
    assert.equal(tail.progress.length, 1)
    assert.match(tool.output.render({}, tail)[0].text, /read the baseline paper/)

    await tool.execute({ op: 'update', id: 't-render', title: 'Render item', kind: 'gated', next: 'review it' }, exec)
    const item = await tool.execute({ op: 'get', id: 't-render' }, exec)
    const lines = tool.output.render({}, item)[0].text
    assert.match(lines, /t-render · todo · unowned · Render item/)
    assert.match(lines, /kind: gated/)
    assert.match(lines, /next: review it/)
    // The removed mirror is not referenced anywhere in the rendered output.
    assert.doesNotMatch(lines, /worklog\/t-render\.md/)
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('research_migrate scan and plan render blocks and write nothing', async () => {
  const fs = await import('node:fs')
  const os = await import('node:os')
  const path = await import('node:path')
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-render-migrate-'))
  try {
    fs.mkdirSync(path.join(cwd, 'worklog'), { recursive: true })
    fs.writeFileSync(
      path.join(cwd, 'worklog', 'INDEX.md'),
      '| id | title | owner | status | updated | next |\n| --- | --- | --- | --- | --- | --- |\n| t-legacy | Legacy gate | lead | todo | 2026-11-01 | go |\n',
      'utf8'
    )
    const tools = []
    apply(fakeContext(tools))
    const tool = tools.find((entry) => entry.name === 'research_migrate')
    assert.ok(tool, 'research_migrate is registered')
    const exec = { agent: { session: { header: { cwd } } } }

    const scan = await tool.execute({ op: 'scan' }, exec)
    const scanText = tool.output.render({}, scan)[0].text
    assert.match(scanText, /schema: 0 -> 2 \(migration needed\)/)
    assert.match(scanText, /index: 1 row\(s\)/)

    const plan = await tool.execute({ op: 'plan' }, exec)
    const planText = tool.output.render({}, plan)[0].text
    assert.match(planText, /dry run: 1 item\(s\)/)
    assert.match(planText, /t-legacy · todo · Legacy gate/)
    assert.match(planText, /Nothing has been written/)
    assert.equal(fs.existsSync(path.join(cwd, '.research')), false)

    const refused = await tool.execute({ op: 'apply' }, exec)
    assert.match(tool.output.render({}, refused)[0].text, /confirm: true/)
  } finally {
    fs.rmSync(cwd, { recursive: true, force: true })
  }
})

test('the worklog and design descriptions carry the docs naming rule', () => {
  const tools = []
  apply(fakeContext(tools))
  const worklog = tools.find((definition) => definition.name === 'research_worklog')
  const design = tools.find((definition) => definition.name === 'research_design')
  assert.ok(worklog && design, 'research_worklog and research_design are registered')
  const deliverables = worklog.parameters.properties.deliverables.description
  // The panel button opens whatever path the item records, so the rule has to
  // reach the model at the moment it writes the path, not only in the prompt.
  assert.match(deliverables, /001-<slug>/)
  assert.match(deliverables, /docs\/reports\/INDEX\.md/)
  assert.match(deliverables, /never renumbered/)
  assert.match(deliverables, /ASCII/)
  assert.match(design.description, /revise it in place/)
})
