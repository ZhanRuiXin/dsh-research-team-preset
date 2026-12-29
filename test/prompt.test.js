/**
 * The preset persona: one shared core for the Lead and every teammate, plus a
 * per-agent role section. The role briefs are also user-invocable skills, but
 * the model must not load them: the injected section is what makes the
 * assignment independent of a first-turn skill load.
 */

import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

const prompt = await import('../plugin/prompt.js')
const { clearRoles, rememberRole } = await import('../plugin/role-context.js')

test('shared and role instructions contain no Chinese text or CJK punctuation', () => {
  const root = new URL('../prompt/', import.meta.url)
  const files = readdirSync(root, { recursive: true }).filter(name => name.endsWith('.md'))
  assert.ok(files.includes('core.md') && files.length >= 10)
  for (const name of files) {
    const lines = readFileSync(new URL(name.replaceAll('\\', '/'), root), 'utf8').split('\n')
    lines.forEach((line, i) => assert.doesNotMatch(line, /[\p{Script=Han}，。；：？！、【】（）]/u, `${name}:${i + 1}`))
  }
})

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
  assert.ok(core.length > 15000 && core.length < 21000, `core is ${core.length} chars; the shared prompt budget is 21,000`)
  assert.doesNotMatch(core, /todo_write|TodoWrite|todo list/i)
})

test('both research prompts name the Agent Mode CUA binding', () => {
  const core = prompt.corePrompt()
  assert.match(core, /Use `tools\.cua` for CUA when exposed\./)
  assert.doesNotMatch(core, /tools\.cua_run_code/)
  const lite = prompt.litePrompt()
  assert.match(lite, /load `computer-use`, use `tools\.cua`/)
  assert.doesNotMatch(lite, /tools\.cua_run_code/)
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
  assert.match(reviewer, /only write is the verdict and its evidence.*`research_worklog op=update`/)
  assert.match(reviewer, /do not change its status, owner or scope/)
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
  const handoff = prefix.text.split('\n').find(line => line.includes('APP_APPROVAL_UNAVAILABLE'))
  assert.ok(handoff, 'members need the CUA approval handoff')
  assert.match(handoff, /send_message.*lead.*app ID.*purpose/)
  assert.match(handoff, /reselect.*only after/)
  assert.match(handoff, /APP_ACCESS_TIMED_OUT/)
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
  const consent = leadBrief.split('## CUA access')[1]?.split('## ')[0]
  assert.ok(consent, 'Lead needs CUA request triage')
  assert.match(consent, /Only the user can grant/)
  assert.match(consent, /one pending request.*app ID/)
  assert.match(consent, /cua\.getApp.*send_message/s)
  assert.match(consent, /APP_ACCESS_TIMED_OUT.*never retry automatically/s)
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

test('the preset-scoped worklog shadower defers to the shared core', () => {
  const plugin = readFileSync(new URL('../plugin/index.js', import.meta.url), 'utf8')
  const shadower = plugin.match(/const WORKLOG_PROTOCOL_EN = `([\s\S]*?)`\n/)?.[1]
  assert.ok(shadower, 'the order-180 worklog section is declared')
  assert.match(shadower, /shared core prompt/)
  assert.match(shadower, /single authority/)
  assert.ok(shadower.length < 1000, `the shadower is ${shadower.length} chars; the protocol belongs to core.md`)
  assert.doesNotMatch(shadower, /Claim before working|Internal steps are items/)
  assert.match(plugin, /name: 'plugin:dsh-research-team-worklog',\n\s*order: 180,\n\s*text: WORKLOG_PROTOCOL_EN/)
})

test('decision, ownership and approval rules have one voice', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const advisor = readFileSync(new URL('../prompt/roles/advisor.md', import.meta.url), 'utf8')
  assert.match(core, /only the Lead records decisions/)
  assert.match(core, /The Lead owns no open work item/)
  assert.match(core, /the Lead reopens it to `todo` and reassigns it to a fresh member of the right role/)
  assert.match(core, /Only the user's acceptance closes a gated item/)
  assert.match(advisor, /return the verdict in your reply for the Lead to record/)
  assert.doesNotMatch(advisor, /record a verdict with `research_decision`/)
  assert.doesNotMatch(advisor, /Record diagram-level objections as notes/)
  assert.match(lead, /an item owned by you/)
  assert.doesNotMatch(lead, /owned by you that is not integration/)
  assert.match(lead, /cannot substitute for the user's acceptance of a gated item/)
  assert.match(core, /Switching modes does not resolve existing blockers/)
  assert.match(core, /Returning to `todo` does not resolve a user-only prerequisite or authorize dependent work/)
  assert.match(lead, /Returning to `todo` does not authorize work behind a pending prerequisite/)
})

test('the writer exports a bibliography instead of citing Zotero item keys', () => {
  const writer = readFileSync(new URL('../prompt/roles/writer.md', import.meta.url), 'utf8')
  assert.match(writer, /8-character Zotero item key/)
  assert.match(writer, /lookup keys, not LaTeX citation keys/)
  assert.match(writer, /research_zotero op=export format=bibtex/)
  assert.match(writer, /docs\/paper\/refs\.bib/)
  assert.doesNotMatch(writer, /take `\\cite\{key\}` from there/)
})

test('the smoke-test exemption and team-task boundary are defined', () => {
  const core = prompt.corePrompt()
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')
  assert.match(core, /trivial smoke test is exempt from registration only if/)
  assert.match(core, /writes no manifest, contributes no number to a claim/)
  assert.match(core, /Use team tasks only for transient assignments that produce no evidence/)
  assert.match(runner, /beyond an exempt trivial smoke test/)
})

test('an active research objective keeps looping after a negative result', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const advisor = readFileSync(new URL('../prompt/roles/advisor.md', import.meta.url), 'utf8')
  const designer = readFileSync(new URL('../prompt/roles/designer.md', import.meta.url), 'utf8')
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')

  assert.match(core, /ends only that line/)
  assert.match(core, /the loop runs without a host goal/)
  assert.match(core, /A goal never triggers work/)
  assert.match(core, /no ralph loops/)
  assert.doesNotMatch(core, /Do not use goal or ralph loops for long-running work/)

  assert.match(lead, /## Research loop/)
  assert.match(lead, /A substantive research objective runs by default as a continuing loop/)
  assert.match(lead, /run the least costly test that can discriminate the live hypotheses or settle the next decision/)
  assert.match(lead, /A stopped line ends that line, not the program/)
  assert.match(lead, /Do not wait for the user, a host goal round, or a new instruction/)
  assert.match(lead, /The loop must run without a host goal/)
  assert.match(lead, /active teammates and running jobs keep it moving, and their messages wake the next turn/)
  assert.match(lead, /yield the turn with a brief status naming what is running, the approved-not-started queue and next run \(or that the queue is empty\), how long the constrained resource has been busy or idle, and what result will resume work/)
  assert.match(lead, /That incoming message starts the next turn and you continue immediately/)
  assert.match(lead, /If a ready step exists and nobody is executing it, dispatch it now; never yield with the team idle/)
  assert.match(lead, /optional bookkeeping, not the loop engine/)
  assert.match(lead, /or recreate it if the user paused or cleared it/)
  assert.match(lead, /Do not invent preconditions the project has not committed to/)
  assert.match(lead, /Required scientific reviews, gates and approvals still gate launch/)
  assert.match(lead, /a routine next-step choice is not a worklog blocker/)
  assert.match(lead, /Interim progress notes, answers to user questions, and status-bearing yields are not completion handoffs/)
  assert.match(lead, /When you stop, state what is running, the approved-not-started queue and next start, how long each constrained resource has been busy or idle, the budget and deadline left, and what would restart the loop/)
  assert.match(lead, /For an active research objective, a final handoff is for a stopping condition in Research loop/)
  assert.match(lead, /Answering a user question is not a stopping condition/)
  assert.match(lead, /Stop only when the objective is met, the objective's own budget or deadline is exhausted/)
  assert.match(lead, /When direction is unclear or no admissible next step is evident, consult the advisor/)
  assert.match(lead, /That covers direction, framing, scope reading and candidate choice, not only scientific uncertainty/)
  assert.match(lead, /A genuine user-only blocker follows the project's decision mode and pauses only the action that needs the user/)
  assert.match(lead, /Direction, scope reading, candidate choice and scientific uncertainty go to the advisor/)
  assert.match(lead, /prerequisite needed for every admissible next step lies outside the team's authority/)
  assert.match(lead, /leave the plan's `next` current/)

  assert.match(advisor, /`stop` ends the line, not the research objective/)
  assert.match(advisor, /A stop verdict ends the line or claim under review/)
  assert.match(designer, /draft the next candidate or revision without waiting for a new user request/)
  assert.match(runner, /A closed run is not the end of the loop/)
})

test('one blocked gate, failed run or orphaned item does not halt the program', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')
  const researcher = readFileSync(new URL('../prompt/roles/researcher.md', import.meta.url), 'utf8')

  assert.match(core, /Between gates, brief progress notes and status-only yields are allowed/)
  assert.match(core, /do not start it, tell the user approval is needed, and keep independent authorized work moving/)
  assert.match(core, /after a failure is fixed, relaunch only as a newly admitted run/)
  assert.match(core, /the objective continues within its budget/)
  assert.match(core, /Lead and runner decide whether to adopt, restart or stop within existing approval and budget/)
  assert.match(core, /the Lead reopens it to `todo` and reassigns it to a fresh member of the right role/)
  assert.match(lead, /a gate on one line pauses only that line/)
  assert.match(runner, /relaunch a failed run only as a newly admitted run after its cause is fixed/)
  assert.match(researcher, /import the version of record through `research_zotero`/)
  assert.match(researcher, /use host Zotero write tools only when the user wants to review each change/)
})

test('a scope incident or unanswered question never becomes a self-imposed research hold', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const advisor = readFileSync(new URL('../prompt/roles/advisor.md', import.meta.url), 'utf8')
  const data = readFileSync(new URL('../prompt/roles/data.md', import.meta.url), 'utf8')

  assert.match(core, /a pending or aborted question is not a refusal, and a limit on one action never suspends unrelated authorized work/)
  assert.match(core, /After an over-read, stop that access, quarantine its output, record it and resume the compliant path/)
  assert.match(lead, /A limit on one read, dataset or line never suspends unrelated authorized work/)
  assert.match(lead, /a self-inflicted scope error never revokes the user's authorization for the program/)
  assert.match(lead, /stop that access at once, quarantine or discard the affected artifacts/)
  assert.match(lead, /record the incident with the actual boundary, fix the reader or guard/)
  assert.match(lead, /resume the narrowest compliant path under the existing authority/)
  assert.match(lead, /Do not turn it into a project-wide pause/)
  assert.match(lead, /do not ask the user to re-authorize work already allowed/)
  assert.match(lead, /do not call a self-imposed hold the user's refusal or an approval gate/)
  assert.match(lead, /never to ask again for authority already granted/)
  assert.match(lead, /treat it as unanswered—not as a refusal or a stop order/)
  assert.match(lead, /the pending question limits only the action that depends on it/)
  assert.match(lead, /If the question was unnecessary or is already answered by standing instructions, withdraw it and continue/)
  assert.match(advisor, /first consult for direction, scope interpretation and candidate choice/)
  assert.match(advisor, /Do not send the Lead back to pause or ask the user to choose the direction/)
  assert.match(advisor, /if the only valid choice belongs to the user, still name the best admissible next step and what independent work can proceed/)
  assert.match(data, /A checksum or integrity check is not a license to scan more/)
  assert.match(data, /if verification cannot be done inside the permitted slice, return the limitation and propose a narrower method before reading/)
  assert.match(data, /If you accidentally exceed the scope, stop immediately, do not open more bytes, quarantine the affected hashes or outputs/)
})

test('a rolling resource pipeline keeps scarce capacity fed and the queue visible', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')
  const designer = readFileSync(new URL('../prompt/roles/designer.md', import.meta.url), 'utf8')
  const builder = readFileSync(new URL('../prompt/roles/builder.md', import.meta.url), 'utf8')

  assert.match(core, /Several approved runs may execute concurrently within capacity and each run's budget/)
  assert.match(core, /Prepare and register candidates before the current run ends; in required mode ask the user for approval early/)
  assert.match(core, /A candidate is queue-ready only when its code, config, launcher and any required scientific review are complete/)
  assert.match(core, /When a scarce resource is free, start the eligible approved run that fits/)
  assert.match(core, /never hold it idle for a preferred pairing/)
  assert.match(core, /If none fits, report the missing prerequisite and keep other work moving/)

  assert.match(lead, /Own pipeline throughput, not only the current run/)
  assert.match(lead, /keep a visible queue of approved-not-started runs/)
  assert.match(lead, /single-GPU concurrency limits runs, not registration or what the user can see/)
  assert.match(lead, /one running card and 20 approved-not-started records is a 21-row experiment view, not a one-row queue/)
  assert.match(lead, /present the next batch to the user early while the current run executes/)
  assert.match(lead, /Registering or approving a candidate does not launch it/)
  assert.match(lead, /When capacity is available, have the runner start the next eligible approved run that fits/)
  assert.match(lead, /a thin queue is a scheduling problem, not a team-wide pause/)
  assert.match(lead, /never present registration count, approvals issued, drafts, "ready for approval" or PASS counts as throughput/)

  assert.match(runner, /Keep a resource-aware queue of candidate runs/)
  assert.match(runner, /approved-not-started rows are the visible queue, not hidden records/)
  assert.match(runner, /Register the next candidate as soon as its design is ready/)
  assert.match(runner, /Complete means code, config, launcher and any required scientific review are finished/)
  assert.match(runner, /When a constrained resource is free, start the highest-priority approved run that fits/)
  assert.match(runner, /never hold a scarce resource idle while a fitting approved run is queued/)
  assert.match(runner, /the exact gap \(code, config, launcher, scientific review or approval\), its owner and the expected time to the next start/)

  assert.match(designer, /including required resources, expected duration and priority/)
  assert.match(designer, /when the Lead reports a thin queue for a bottleneck, design farther ahead/)

  assert.match(builder, /Work ahead of the current run/)
  assert.match(builder, /once the designer has the next candidate, build its config, command, tests and any code it needs/)
  assert.match(builder, /Hand the runner a ready package with its resource needs and expected run duration/)
  assert.match(builder, /a ready package is not a launch, and the normal manifest and approval still apply/)
})

test('queue state is user-visible and never inferred from a truncated list', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')

  assert.match(core, /Capacity limits concurrency, never registration or display/)
  assert.match(core, /Every approved-not-started run belongs to the user-visible launch queue alongside the running job/)
  assert.match(core, /The panel, `research_experiment op=list` and `research_state` list every unfinished run first/)
  assert.match(core, /A single running card never means the queue has one row, and an empty or truncated list never proves a run does not exist/)
  assert.match(core, /The Lead reports queue and capacity state to the user as research-relevant state, not internal bookkeeping/)
  assert.match(core, /Never claim what the panel shows from manifest files alone/)
  assert.match(core, /if the reminder count and the tool list disagree, or the panel hides a record the manifests show as approved or running, report the mismatch as a defect/)

  assert.match(lead, /Every status about experiments names what is running, the approved-not-started queue \(count and next run\), what awaits user approval and whether a constrained resource is idle/)
  assert.match(lead, /When the queue is empty or a resource is idle while a next candidate is expected, say so plainly and name the owner and next action/)
  assert.match(lead, /Never present registrations, approvals, PASS counts, drafts or "ready for approval" as progress toward the next run/)
  assert.match(lead, /If the reminder count and the tool list disagree, or the panel shows no queue while manifests record approved runs, treat it as a defect: do not claim the panel works/)

  assert.match(runner, /`research_experiment op=list` lists every unfinished run first; approved-not-started rows are the visible queue, not hidden records/)
  assert.match(runner, /Flag missing approvals to the Lead and present pending runs for approval while the current run executes/)
  assert.match(runner, /Never describe queued or approved records as running/)

  assert.doesNotMatch(lead, /Keep handoffs, retries, errors and bookkeeping internal unless they affect interpretation or decisions/)
  assert.doesNotMatch(lead, /keep at least one useful, resource-compatible candidate registered and ready for approval before capacity frees/)
  assert.doesNotMatch(core, /Report science and decisions to the user, not internal mechanics/)
  assert.doesNotMatch(core, /Reviewer checks `git diff <base>\.\.<head>` and reruns tests/)
})

test('reviewers judge scientific validity, not mechanical ceremony', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const reviewer = readFileSync(new URL('../prompt/roles/reviewer.md', import.meta.url), 'utf8')
  const builder = readFileSync(new URL('../prompt/roles/builder.md', import.meta.url), 'utf8')
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')

  assert.match(core, /Review conclusions, not ceremony/)
  assert.match(core, /Hashes, manifest pins, generated-config or schema checks, import paths, launcher syntax and typos are deterministic checks owned by scripts, CI, the runner's pre-flight and the builder's tests; they are not reviewer gates/)
  assert.match(core, /A mechanical fix that changes no scientific behavior needs no new review, only the owner's rerun of the failing check/)
  assert.match(lead, /hashes, pins, generated-config or schema checks, import paths, launcher syntax and typos are deterministic checks for scripts, CI and the owner, never reviewer gates/)
  assert.match(lead, /a mechanical fix that changes no scientific behavior needs no re-review/)

  assert.match(reviewer, /## Review boundary/)
  assert.match(reviewer, /Review only what can change a claim or its truth conditions/)
  assert.match(reviewer, /Do not open a review for file hashes, manifest pins, generated-config or schema checks, import paths, launcher syntax, formatting or typos/)
  assert.match(reviewer, /Do not issue PASS for a package that only proves byte identity or "ready to launch"; mark that work "no scientific review needed"/)
  assert.match(reviewer, /A mechanical fix that changes no scientific behavior needs no new review, only the owner's rerun of the failing check/)
  assert.match(reviewer, /do not require a fresh reviewer PASS for every config regeneration, rebind or typo repair/)
  assert.match(reviewer, /For purely mechanical work with no claim-changing content, record "no scientific review needed" instead of a PASS verdict/)
  assert.match(reviewer, /Require and run the cheapest deterministic check that crosses the boundary the claim depends on/)
  assert.match(reviewer, /A smoke test that stops before that boundary cannot clear it/)
  assert.match(reviewer, /Mechanical integration faults .* belong to the owner's tests and a rerun of the failing check, not to a scientific FAIL/s)

  assert.match(core, /The builder runs the smallest deterministic regression that crosses every boundary the run will cross/)
  assert.match(core, /a smoke that stops before the boundary proves nothing about it/)
  assert.match(builder, /Do not call a package ready until its acceptance check passes and you have run the smallest deterministic regression that crosses every boundary the run will cross/)
  assert.match(builder, /a smoke that stops before the boundary is not evidence for it/)
  assert.match(builder, /Mark a mechanical fix that changes no scientific behavior as such: rerun the failing check; it needs no new reviewer gate/)
  assert.match(builder, /Pass deterministic checks \(hashes, pins, schema, imports, launcher syntax\) through your tests and the runner's pre-flight, not to the reviewer/)
  assert.match(runner, /approved-not-started rows are the visible queue, not hidden records/)
})

test('prompt guidance matches the experiment and worklog interfaces', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')

  assert.match(core, /research_experiment op=register` for question, hypothesis, decision rule \(expected outcome, effect size, refutation and kill criterion\), seeds and budget/)
  assert.match(core, /Record baseline, cheapest pilot, confounds and protocol details in the design and work item/)
  assert.doesNotMatch(core, /op register for question, hypothesis, expected outcome and effect size, refutation, kill criterion, baseline/)
  assert.match(core, /Never edit experiment settings, manifest or approval fields by hand/)
  assert.match(lead, /only the user approves in required mode/)
  assert.match(runner, /Only the user may approve a required run or change approval settings/)
  assert.match(runner, /research_experiment op=start` using the run and its actual `startedAt/)
  assert.doesNotMatch(runner, /Launch with the recorded configuration, record `startedAt`, the command, host/)
})

test('compression retains the original hard boundaries and delivery conventions', () => {
  const core = prompt.corePrompt()
  const researcher = readFileSync(new URL('../prompt/roles/researcher.md', import.meta.url), 'utf8')
  const data = readFileSync(new URL('../prompt/roles/data.md', import.meta.url), 'utf8')
  const reviewer = readFileSync(new URL('../prompt/roles/reviewer.md', import.meta.url), 'utf8')

  assert.match(core, /Use only real data and real sources/)
  assert.match(core, /never use process, filesystem or child-process APIs inside it/)
  assert.match(core, /report folders are `001-<slug>` \(three digits, append-only, never renumbered, gaps allowed\)/)
  assert.match(researcher, /searches items first, then full text and annotations/)
  assert.match(researcher, /reuse its PDFs and annotation passages before looking elsewhere/)
  assert.match(data, /one canonical `report\.md` plus any same-stem export/)
  assert.match(reviewer, /Do not soften a FAIL to be polite/)
  assert.match(reviewer, /You never launch or run an experiment yourself or edit the code/)
})

test('the Lead resets at a phase boundary and every member leaves a takeover-ready record', () => {
  const core = prompt.corePrompt()
  const lead = readFileSync(new URL('../prompt/roles/lead.md', import.meta.url), 'utf8')

  assert.match(core, /Succession: a same-role successor sees none of the old chat; leave the work item, evidence and next step complete in the ledger/)
  assert.match(core, /allocates its next alias \(`builder-1` first, then `builder-2`/)
  assert.match(lead, /Use research_team_member op=reset in two situations/)
  assert.match(lead, /a phase has ended and the next assignment shares no facts with the member's session/)
  assert.match(lead, /Pass `item` with the worklog id so the first task is built from the item/)
  assert.match(lead, /`phase-boundary`, `context-pressure`, `session-recovery` or `other`/)
  assert.match(lead, /Do not reset a member that still holds unrecorded state, uncommitted changes, a run in flight/)
  assert.match(lead, /cache expiry alone is not a reason to reset/)
  assert.match(lead, /the tool allocates the role's next alias — `builder-1` for the first member, `builder-2` for the next/)
  assert.match(lead, /op=restore brings back its earlier conversation but refuses while another active member of the role exists/)
  assert.match(lead, /op=reset replaces an active member; if the member is already archived, use op=restore or spawn the role again instead/)
})

test('the runner monitors training continuously', () => {
  const core = prompt.corePrompt()
  const runner = readFileSync(new URL('../prompt/roles/runner.md', import.meta.url), 'utf8')

  assert.match(core, /runner: starts and continuously monitors runs/)
  assert.match(runner, /monitor them continuously/)
  assert.match(runner, /Start and continuously monitor training and evaluation/)
})

test('the prompts name no skills outside the preset', () => {
  const core = prompt.corePrompt()
  const promptDir = new URL('../prompt/', import.meta.url)
  const files = [new URL('core.md', promptDir), ...readdirSync(new URL('roles/', promptDir)).filter((f) => f.endsWith('.md')).map((f) => new URL(`roles/${f}`, promptDir))]
  const unshipped = /background-training-monitor|experiment-logging|run-repro|leak-audit|paper-review|content-research-writer|thesis-figure-skill|paper-fetch/

  for (const file of files) assert.doesNotMatch(readFileSync(file, 'utf8'), unshipped, `unshipped skill named in ${file.pathname}`)
  assert.match(core, /including for experiment logging, run monitoring, leakage review, reproduction/)
  assert.match(core, /when installed, host `zotero_\*` reads cover the rest/)
  assert.match(core, /If the host `zotero_\*` tools are installed/)
  assert.match(core, /`mnemon_\*` when installed for durable notes/)
  assert.match(core, /never launch desktop Word, Excel or PowerPoint/)
  assert.match(core, /Load only task-relevant skills/)
})
