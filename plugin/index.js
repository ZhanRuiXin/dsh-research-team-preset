/**
 * Research-team helpers.
 *
 * 1. `research_project` — resolve the calling session's DSH project
 *    (workspaceId, title, path), because a work item must land in the right
 *    project and workspace ids are random.
 * 2. An English coordination-ledger section registered at this preset's
 *    scope: the worklog store under `.research/worklog/` is the record, and
 *    `.research/worklog/PROGRESS.md` is the team's internal narrative log.
 * 3. `research_workspace_init` — idempotent durable-tracking bootstrap for a
 *    workspace: seed `.research/worklog/` when missing, and initialize a git
 *    repository when the workspace is not already inside one. The agent
 *    decides when to call it; it writes at the registered project root so
 *    every session on the project shares one worklog, never creates a nested
 *    repository, and never commits.
 * 4. `research_scope_check` — compare a role's changed files (explicit paths or
 *    a `git diff`) with that role's default write envelope, so an out-of-scope
 *    handoff fails before the work item reaches review.
 */

import { execFile, spawn as spawnProcess } from 'node:child_process'
import fs from 'node:fs'
import { checks, pipelineParams, policyRequest, readPolicy, registration, stopAssessment } from './policy.js'
import { hasApproval, pipelineFields, runArchitectures, summarizePipeline } from './pipeline.js'
import { ARCH_ACTIVE_MAX, activeArchitectureCount, architectureArchiveHint, architectureDir, readArchitectureCard, sanitizeCardId, setArchitectureArchived } from './architecture-store.js'
import { autoArchiveEnabled, finishPendingArchives, removalError, setAutoArchive } from './architecture-life.js'
export { setPolicy } from './policy.js'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import dagre from '@dagrejs/dagre'

import {
  appendDecision,
  appendEvidence,
  appendProgress,
  claimItem,
  gateItem,
  listDecisions,
  listActivity,
  listDesigns,
  listEvidence,
  listItems,
  decideItem,
  readProgress,
  readDesign,
  readItem,
  readPlan,
  readWorklogSettings,
  ADVISOR_GUIDANCE,
  saveDesign,
  upsertItem,
  worklogDirs,
  worklogSummary,
  writePlan,
  writeWorklogSettings
} from './worklog.js'
import {
  SCHEMA_VERSION,
  applyMigration,
  planMigration,
  rollbackMigration,
  scanProject,
  verifyMigration
} from './migrate.js'
import { ROLE_NAMES, modelForRole } from './settings-store.js'
import { workspaceDirectory, workspaceOfSession } from './workspace-path.js'
import {
  installLeadGate,
  isLeadRoot,
  isLiteRoot,
  markLeadRoot,
  releaseLeadTools,
  RESEARCH_LITE_PRESET_ID,
  RESEARCH_PRESET_ID,
  restrictLeadTools,
  setLeadPresetReader,
  unmarkLeadRoot
} from './lead-gate.js'
import {
  CANCELABLE_RUN_STATES,
  TERMINAL_RUN_STATES,
  deriveRunState,
  isOpenRunState,
  readExperimentSettings,
  selectRuns,
  writeExperimentSettings
} from './runs.js'

export {
  CANCELABLE_RUN_STATES,
  EXPERIMENT_STATES,
  OPEN_RUN_STATES,
  deriveRunState,
  readExperimentSettings,
  writeExperimentSettings
} from './runs.js'

export const name = 'research-project'

export const inject = ['tools', 'workspaceRegistry', 'systemPrompt', 'webServer', 'agents', 'subagents', 'sessionQuery']

const execFileAsync = promisify(execFile)

const NL = String.fromCharCode(10)
const TEAM_MEMBER_EVENT = 'team/member'
const CACHE_LIMIT = 32
const MEMBERS_CACHE_LIMIT = 64
// The legacy team log only exists on sessions recorded before teammates became
// subagents. Re-reading it on every five-second panel refresh repeats a full
// session-log scan for a value that cannot change; keep the first observation.
const legacyTeamCache = new Map()
// members.jsonl is small but read on the same refresh; reuse the parsed rows
// until the file changes.
const teamMembersCache = new Map()
// A roster read can fail transiently: listDescendants has a four-second
// timeout, and the session's Agent is briefly unavailable while a turn hands
// over. Keep the last good rows for a few polls so one failed read does not
// blank the team grid and bring it back on the next poll.
const TEAM_ROSTER_FALLBACK_MS = 30 * 1000
const teamRosterFallback = new Map()

const PLAN_TEMPLATE = (objective) => `# PLAN

- objective: ${objective}
- milestone: TODO
- active: none
- blocked: none
- decisions: none
- next: TODO
`

const GITIGNORE_TEMPLATE = `tmp/
*.log
__pycache__/
.venv/
.dsh-worktrees/
`

/**
 * Preset-scoped shadower for the third-party worklog prompt. The protocol
 * itself lives in prompt/core.md; do not restate it here, or the two copies
 * drift apart. Keep this section registered at order 180 so the English
 * research-team protocol stays the only one agents in this preset see.
 */
const WORKLOG_PROTOCOL_EN = `The worklog protocol for Research Team Mode is the shared core prompt (Coordination ledger, Deliverables, Experiment admission, Session continuity, and your role brief). It is the single authority for the ledger, deliverables and team discipline; any other worklog or task-board protocol does not apply in this preset. The worklog lives at the project root from research_project; for a pre-0.4 layout, run research_migrate op=scan before trusting the JSON store.`

const WORKLOG_PROTOCOL_LITE = `The worklog protocol for Research Mode is this preset's own researcher manual (Working record and state, Experiments and runs, Deliverables and architecture cards, Continuity and reporting). It is the single authority for the ledger, evidence and deliverables; any other worklog or task-board protocol does not apply in this preset. The worklog lives at the project root from research_project; for a pre-0.4 layout, run research_migrate op=scan before trusting the JSON store.`

async function runGit(cwd, args) {
  return execFileAsync('git', args, { cwd, windowsHide: true, maxBuffer: 1024 * 1024 })
}

function oneLine(value) {
  return String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim()
}

/**
 * Idempotently bootstrap durable work tracking in one workspace.
 *
 * - Seeds `.research/worklog/plan.json` with the objective; an existing store
 *   is kept unchanged. A legacy markdown worklog is reported, never imported:
 *   research_migrate is the reviewed path that also recovers card bodies.
 * - Initializes a git repository only when the workspace is not already inside
 *   one; a nested repository is never created and nothing is committed.
 * - Adds a minimal `.gitignore` only when it created the repository and the
 *   workspace has none.
 *
 * @param {string} cwd - workspace directory to initialize.
 * @param {string} [objective] - one-line goal seeded into .research/worklog/plan.json.
 * @returns {Promise<object>} `{ cwd, gitState, repoRoot, created, notes }`.
 */
export async function initWorkspace(cwd, objective = '') {
  const created = []
  const notes = []
  let repoRoot
  try {
    const { stdout } = await runGit(cwd, ['rev-parse', '--show-toplevel'])
    repoRoot = stdout.trim()
    notes.push(`git: already inside a repository at ${repoRoot}`)
  } catch {
    repoRoot = undefined
  }

  let gitState
  if (repoRoot !== undefined) {
    gitState = 'existing'
  } else {
    try {
      await runGit(cwd, ['init'])
      gitState = 'created'
      notes.push('git: initialized a new repository (nothing committed)')
    } catch (error) {
      gitState = 'failed'
      notes.push(`git: init failed (${oneLine(error instanceof Error ? error.message : error)})`)
    }
  }

  const dirs = worklogDirs(cwd)
  if (!fs.existsSync(dirs.planFile)) {
    const goal = oneLine(objective)
    writePlan(cwd, { objective: goal.length > 0 ? goal : 'TODO' })
    created.push('.research/worklog/plan.json')
  } else {
    notes.push('worklog: the JSON store already exists; nothing was overwritten')
  }
  // A pre-0.4 project still has the generated markdown mirror. Never import it
  // silently here: it is a lossy read, and research_migrate is the reviewed,
  // backed-up path that also recovers card bodies and the evidence table.
  const legacy = ['PLAN.md', 'INDEX.md']
    .filter((name) => fs.existsSync(path.join(cwd, 'worklog', name)))
  if (legacy.length > 0) {
    notes.push(
      'legacy worklog detected at worklog/: run research_migrate op=scan, then op=plan, then op=apply with confirm after the user approves; nothing was imported here'
    )
  }

  if (gitState === 'created') {
    const ignorePath = path.join(cwd, '.gitignore')
    if (!fs.existsSync(ignorePath)) {
      fs.writeFileSync(ignorePath, GITIGNORE_TEMPLATE, 'utf8')
      created.push('.gitignore')
    }
  }

  return {
    cwd,
    gitState,
    ...(repoRoot === undefined ? {} : { repoRoot }),
    created,
    notes,
  }
}

/**
 * Default write envelope per standard role. `null` means unrestricted (the
 * Lead). A project may narrow or extend an envelope in AGENTS.md or on the
 * work item; this table is the default the check falls back to.
 */
export const WRITE_ENVELOPES = Object.freeze({
  advisor: Object.freeze([]),
  researcher: Object.freeze(['literature/', 'notes/', '.research/docs/', '.research/literature.json']),
  data: Object.freeze(['data/', 'manifests/', 'scripts/', 'reports/', 'docs/reports/']),
  designer: Object.freeze(['docs/design/', '.research/designs/', '.research/architecture/']),
  builder: Object.freeze(['src/', 'configs/', 'tests/']),
  runner: Object.freeze(['runs/', 'logs/', 'checkpoints/']),
  reviewer: Object.freeze([]),
  writer: Object.freeze(['docs/paper/', 'docs/figures/', 'paper/', 'figures/']),
  lead: null
})

/**
 * Paths the tools write themselves. They are not a role's work, so a handoff
 * that includes them must not fail the envelope check; a role-owned path under
 * `.research/` (docs/, designs/, literature.json, architecture/) is still
 * checked normally.
 */
const INTERNAL_STATE_PATHS = Object.freeze([
  '.research/worklog/',
  '.research/decisions.jsonl',
  '.research/evidence.jsonl',
  '.research/schema.json',
  '.research/migration-report.json',
  '.research/experiment-settings.json',
  '.research/architecture-settings.json',
  '.research/team/'
])

function isInternalStatePath(file) {
  const normalized = normalizeRepoPath(file)
  return INTERNAL_STATE_PATHS.some((entry) => (
    entry.endsWith('/') ? normalized === entry.slice(0, -1) || normalized.startsWith(entry) : normalized === entry
  ))
}

/**
 * `docs/` naming standard: reports are an append-only series and carry a
 * number, a design is addressed by its design id, a paper has one fixed entry
 * and numbered section files, and a shared figure carries a `fig-` prefix.
 * Numbering is for a series only; one canonical artifact per deliverable is
 * addressed by its own name.
 */
const DOCS_REPORT_DIR = /^\d{3}-[a-z0-9][a-z0-9-]*$/
const DOCS_PAPER_FILE = /^(main|\d{2}-[a-z0-9][a-z0-9-]*)\.(tex|md|docx?|pdf)$/
const DOCS_FIGURE_FILE = /^fig-[a-z0-9][a-z0-9-]*\.(pdf|svg|png|jpe?g|eps|webp)$/
const DOCS_SLUG_SEGMENT = /^[a-z0-9][a-z0-9._-]*$/
/** Canonical uppercase file names a docs/ folder may carry. */
const DOCS_UPPER_OK = new Set(['INDEX.md', 'README.md'])

/**
 * Report naming problems under `docs/` without failing a handoff: the envelope
 * decides ownership, while these rules decide whether the deliverable can be
 * found again (`001-<slug>` series, design id, `NN-<slug>` paper sections,
 * `fig-<slug>` figures). Returned as warnings so pre-0.4 projects still pass.
 *
 * @param {string[]} files - repository-relative changed paths.
 * @param {string[]} [designIds] - ids that have a record under .research/designs/.
 * @returns {string[]} one line per problem.
 */
export function docsNamingIssues(files, designIds = []) {
  const ids = new Set(designIds.filter((id) => typeof id === 'string'))
  const issues = []
  const seen = new Set()
  for (const file of Array.isArray(files) ? files : []) {
    const rel = normalizeRepoPath(file)
    if (!rel.startsWith('docs/') || seen.has(rel)) continue
    seen.add(rel)
    const parts = rel.slice('docs/'.length).split('/')
    const loose = parts.filter((part) => !DOCS_SLUG_SEGMENT.test(part) && !DOCS_UPPER_OK.has(part))
    if (loose.length > 0) {
      issues.push(`${rel}: each path segment is a lowercase ASCII slug, got ${loose.map((part) => `"${part}"`).join(', ')}`)
      continue
    }
    const [area, second, ...rest] = parts
    if (area === 'reports') {
      if (second === undefined) continue
      if (second === 'INDEX.md' && rest.length === 0) continue
      if (!DOCS_REPORT_DIR.test(second)) {
        issues.push(`${rel}: a report series numbers its folders 001-<slug> (three digits, append-only, never renumbered)`)
      }
      continue
    }
    if (area === 'design') {
      if (second === undefined) continue
      if (rest.length > 0) {
        issues.push(`${rel}: a design document is one file directly under docs/design/, not a subdirectory`)
        continue
      }
      const base = second.endsWith('.md') ? second.slice(0, -3) : second
      if (!second.endsWith('.md')) {
        issues.push(`${rel}: the design document is markdown named after its design id (docs/design/<design-id>.md)`)
      } else if (ids.size > 0 && !ids.has(base)) {
        issues.push(`${rel}: no design record "${base}" under .research/designs/ — create it with research_design, or name the file after an existing design id`)
      }
      continue
    }
    if (area === 'paper' && second !== undefined) {
      if (!DOCS_PAPER_FILE.test(second)) {
        issues.push(`${rel}: the paper entry is main.tex and its sections are NN-<slug>.tex (two digits), with exports sharing the stem`)
      }
      continue
    }
    if (area === 'figures' && second !== undefined && !DOCS_FIGURE_FILE.test(second)) {
      issues.push(`${rel}: a shared figure is named fig-<slug>.<ext> (pdf, svg, png, jpg, eps or webp)`)
    }
  }
  return issues
}

function normalizeRepoPath(file) {
  return String(file).replace(/\\/g, '/').replace(/^\.\//, '')
}

/**
 * Compare changed files with one role's write envelope.
 *
 * @param {string} role - standard role name.
 * @param {string[]} files - repository-relative changed paths.
 * @param {Record<string, readonly string[] | null>} [envelopes] - envelope table.
 * @returns {object} `{ role, allowed, violations, ok, envelope }`.
 */
export function checkScope(role, files, envelopes = WRITE_ENVELOPES) {
  if (!Object.prototype.hasOwnProperty.call(envelopes, role)) {
    return { error: `unknown role "${role}"; expected one of ${Object.keys(envelopes).join(', ')}` }
  }
  const envelope = envelopes[role]
  const allowed = []
  const violations = []
  for (const file of Array.isArray(files) ? files : []) {
    const normalized = normalizeRepoPath(file)
    if (normalized === '') continue
    if (isInternalStatePath(normalized)) continue
    const inside = envelope === null || envelope.some((root) => {
      const prefix = root.endsWith('/') ? root : `${root}/`
      return normalized === root || normalized.startsWith(prefix)
    })
    if (inside) allowed.push(normalized)
    else violations.push(normalized)
  }
  return { role, allowed, violations, ok: violations.length === 0, envelope }
}

/**
 * Compare changed files with explicit project-relative allowed path prefixes.
 * Research Mode has one owner across every stage, so it checks a task's stated
 * allowed paths instead of a role-owned directory table. Internal tool state
 * is ignored exactly as in `checkScope`.
 *
 * @param {string[]} allow - project-relative path prefixes; a trailing slash is optional.
 * @param {string[]} files - repository-relative changed paths.
 * @returns {object} `{ scope, allow, allowed, violations, ok, envelope }` or `{ error }`.
 */
export function checkAllowedScope(allow, files) {
  if (!Array.isArray(allow)) return { error: 'allow must be an array of project-relative path prefixes' }
  const prefixes = []
  for (const entry of allow) {
    if (typeof entry !== 'string') return { error: 'each allow entry must be a string' }
    let normalized = normalizeRepoPath(entry.trim()).replace(/\/+$/, '')
    if (normalized === '') continue
    if (normalized === '.' || normalized.split('/').includes('..') || /^(\/|[A-Za-z]:)/.test(normalized)) {
      return { error: `allow entry "${entry}" must be a project-relative path prefix without ".."` }
    }
    if (!prefixes.includes(normalized)) prefixes.push(normalized)
  }
  const allowed = []
  const violations = []
  for (const file of Array.isArray(files) ? files : []) {
    const normalized = normalizeRepoPath(file)
    if (normalized === '') continue
    if (isInternalStatePath(normalized)) continue
    const inside = prefixes.some((root) => normalized === root || normalized.startsWith(`${root}/`))
    if (inside) allowed.push(normalized)
    else violations.push(normalized)
  }
  return { scope: 'allow', allow: prefixes, allowed, violations, ok: violations.length === 0, envelope: prefixes }
}

const watchedModules = ['index.js','runs.js','pipeline.js','policy.js','reminder.js','continuity.js','modeled-teammates.js','member-health.js','worklog.js','architecture-store.js','architecture-life.js','../panel/client.js']
function moduleStamp() {
  return watchedModules.map(name => {
    try {
      const stat = fs.statSync(new URL(name, import.meta.url))
      return `${stat.mtimeMs}:${stat.size}`
    } catch { return '?' }
  }).join('|')
}
const loadedStamp = moduleStamp()

function pipelineText(value) {
  const lines = []
  if (value.runtimeInfo?.stale) lines.push('Plugin files changed since load. Reload when safe before trusting this queue.')
  if (value.policy && Object.keys(value.policy).length) lines.push(`Project policy: ${JSON.stringify(value.policy)}`)
  if (value.pipeline) {
    const { trained, scored, resources } = value.pipeline
    lines.push(`All-time evidenced single-model candidates: ${trained} fitted, ${scored} scored. Recorded intervals, not device telemetry.`)
    for (const r of resources) lines.push(`${r.resource}: ${r.running} running, ${r.ready}/${r.target} ready, gap ${r.gap}, next ${r.next || 'none'}, dispatch after live check: ${r.dispatch || 'none'}; blocked ${JSON.stringify(r.blocked)}`)
  }
  return lines.join('\n')
}

function runCardsText(refs) {
  return Array.isArray(refs) ? refs.filter(ref => sanitizeCardId(ref?.id) && Number.isSafeInteger(ref.version)).map(ref => `${ref.id}@v${ref.version}`).join(', ') : ''
}

export function renderExperiment(value) {
  if (value === undefined || value === null) return 'research_experiment: no result'
  if (typeof value.error === 'string') return `research_experiment: ${value.error}`
  if (Array.isArray(value.runs)) {
    const total = Number.isInteger(value.runsTotal) ? value.runsTotal : value.runs.length
    if (total === 0) return ['research_experiment: no runs recorded under runs/.', pipelineText(value)].filter(Boolean).join('\n')
    const open = value.runs.filter((run) => isOpenRunState(run.state))
    const finished = value.runs.filter((run) => isOpenRunState(run.state) === false)
    const openTotal = Number.isInteger(value.openRunsTotal) ? value.openRunsTotal : open.length
    const finishedTotal = Number.isInteger(value.finishedRunsTotal) ? value.finishedRunsTotal : finished.length
    const count = (state) => open.filter((run) => run.state === state).length
    const header = [
      `research_experiment: ${total} run(s)`,
      `${openTotal} open (${count('running')} running, ${count('approved')} approved not started, ${count('awaiting_approval')} awaiting approval, ${count('planned')} planned)`,
      `${finishedTotal} finished`
    ]
    if (finished.length < finishedTotal) header.push(`${finished.length} newest finished shown`)
    const lines = value.runs.map((run) => {
      const approval = run.approval === undefined ? '' : ` · ${run.approval}`
      const cards = runCardsText(run.architectureRefs)
      return `- ${run.name}: ${run.state}${approval}${run.seeds === '' ? '' : ` · seeds ${run.seeds}`}${cards ? ` · ${cards}` : ''}`
    })
    return [header.join(' · '), pipelineText(value), 'open runs first (running, approved not started, awaiting approval, planned), then all finished runs, newest first', ...lines].filter(Boolean).join('\n')
  }
  if (value.policy) return `research_experiment: policy ${JSON.stringify(value.policy)}`
  const parts = []
  if (value.architectureOutcome) parts.push(`Architecture retirement: ${JSON.stringify(value.architectureOutcome)}`)
  if (value.allowed === true) parts.push(`check passed: ${value.stopKind || 'launch'} (no process action)`)
  if (value.stopWarning) parts.push(`Stop warning: ${value.stopWarning}`)
  if (value.launchWarning) parts.push(`Launch reconciliation: ${value.launchWarning}`)
  if (typeof value.prepared === 'boolean') parts.push(`prepared=${value.prepared}`)
  const cards = runCardsText(value.architectureRefs)
  if (cards) parts.push(`architectures=${cards}`)
  if (value.resource) parts.push(`resource=${value.resource}, ETA=${value.eta || 'unknown'}, blocker=${value.blocker || 'none'}`)
  if (value.budgetSource) parts.push(`budget=${value.budget || 'unspecified'} (${value.budgetSource})`)
  if (typeof value.run === 'string') parts.push(`run ${value.run}`)
  if (typeof value.state === 'string') parts.push(value.state)
  if (typeof value.approval === 'string') parts.push(`approval ${value.approval}`)
  if (typeof value.startedAt === 'string') parts.push(`started ${value.startedAt}`)
  if (typeof value.finishedAt === 'string') parts.push(`finished ${value.finishedAt}`)
  return `research_experiment: ${parts.join(' · ') || 'done'}`
}

function renderScope(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  if (value?.scope === 'allow' || Array.isArray(value?.allow)) {
    const allow = Array.isArray(value?.allow) ? value.allow : []
    const total = (Array.isArray(value?.allowed) ? value.allowed.length : 0) +
      (Array.isArray(value?.violations) ? value.violations.length : 0)
    const lines = []
    lines.push(`Scope check against allowed paths: ${value?.ok === true ? 'PASS' : 'FAIL'} (${total} changed file${total === 1 ? '' : 's'})`)
    lines.push(`Allowed paths: ${allow.length > 0 ? allow.join(', ') : '(none)'}`)
    for (const file of Array.isArray(value?.violations) ? value.violations : []) {
      lines.push(`- outside allowed paths: ${file} — narrow the task, obtain approval for the wider scope, or return the change to its owner`)
    }
    const naming = Array.isArray(value?.naming) ? value.naming : []
    for (const issue of naming) lines.push(`- naming: ${issue}`)
    if (naming.length > 0) lines.push('Naming warnings do not fail the scope check; rename before the deliverable reaches the user.')
    if (value?.ok === true) lines.push('Every changed file is inside the allowed paths.')
    return [{ type: 'text', text: lines.join(NL) }]
  }
  const role = String(value?.role ?? '(unknown)')
  const total = (Array.isArray(value?.allowed) ? value.allowed.length : 0) +
    (Array.isArray(value?.violations) ? value.violations.length : 0)
  const lines = []
  lines.push(`Scope check for ${role}: ${value?.ok === true ? 'PASS' : 'FAIL'} (${total} changed file${total === 1 ? '' : 's'})`)
  const envelope = value?.envelope
  lines.push(envelope === null
    ? 'Envelope: unrestricted'
    : `Envelope: ${Array.isArray(envelope) && envelope.length > 0 ? envelope.join(', ') : '(none — write nothing)'}`)
  for (const file of Array.isArray(value?.violations) ? value.violations : []) {
    lines.push(`- outside envelope: ${file} — move it to its owning role, or record an approved exception on the work item before the handoff`)
  }
  const naming = Array.isArray(value?.naming) ? value.naming : []
  for (const issue of naming) lines.push(`- naming: ${issue}`)
  if (naming.length > 0) lines.push('Naming warnings do not fail the envelope; rename before the deliverable reaches the user.')
  if (value?.ok === true) lines.push('Every changed file is inside the envelope.')
  return [{ type: 'text', text: lines.join(NL) }]
}

/* ------------------------------------------------------------------ */
/* Team panel: worklog summary, runs, designs and architecture cards.  */
/* ------------------------------------------------------------------ */

export { architectureDir, readArchitectureCard, sanitizeCardId, setArchitectureArchived, setAutoArchive }
const ARCH_MAX_NODES = 200
const ARCH_MAX_BODY = 256 * 1024
const ARCH_DESC_MAX = 120
const NODE_KINDS = ['input', 'module', 'output', 'data', 'loss', 'note']
const CARD_KINDS = ['method', 'model', 'experiment', 'pipeline']

function finiteOr(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function clampNumber(value, low, high, fallback) {
  return Math.round(Math.min(high, Math.max(low, finiteOr(value, fallback))))
}

function shortText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/* A description is the card's hover summary, not its documentation. Legacy
   cards may be longer, so only refuse a save that introduces or rewrites an
   overlong description; an unchanged legacy value can still be saved. */
function overlongDescriptions(input, previous) {
  const issues = []
  const rawCard = input?.description ?? input?.summary
  const previousCard = previous?.description ?? previous?.summary
  const cardLength = typeof rawCard === 'string' ? Array.from(rawCard.trim()).length : 0
  if (cardLength > ARCH_DESC_MAX && String(rawCard).trim() !== String(previousCard ?? '').trim()) {
    issues.push(`card description is ${cardLength} characters (limit ${ARCH_DESC_MAX})`)
  }
  for (const raw of Array.isArray(input?.nodes) ? input.nodes : []) {
    if (raw === null || typeof raw !== 'object') continue
    const text = raw.description
    if (typeof text !== 'string') continue
    const length = Array.from(text.trim()).length
    if (length <= ARCH_DESC_MAX) continue
    const before = Array.isArray(previous?.nodes)
      ? previous.nodes.find((node) => node !== null && typeof node === 'object' && node.id === raw.id)
      : undefined
    if (text.trim() !== String(before?.description ?? '').trim()) {
      issues.push(`node "${String(raw.id)}" description is ${length} characters (limit ${ARCH_DESC_MAX})`)
    }
  }
  return issues
}

export function normalizeArchitectureCard(input, previous) {
  if (input === null || typeof input !== 'object') return { error: 'card must be an object' }
  const id = sanitizeCardId(input.id ?? previous?.id)
  if (id === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
  const seen = new Set()
  const nodes = []
  for (const raw of Array.isArray(input.nodes) ? input.nodes.slice(0, ARCH_MAX_NODES) : []) {
    if (raw === null || typeof raw !== 'object') continue
    const nodeId = sanitizeCardId(raw.id)
    if (nodeId === undefined || seen.has(nodeId)) return { error: `invalid or duplicate node id: ${String(raw.id)}` }
    seen.add(nodeId)
    nodes.push({
      id: nodeId,
      label: shortText(raw.label, 80) || nodeId,
      description: shortText(raw.description, 200),
      kind: NODE_KINDS.includes(raw.kind) ? raw.kind : 'module',
      x: clampNumber(raw.x, 0, 4000, 40),
      y: clampNumber(raw.y, 0, 4000, 40),
      w: clampNumber(raw.w, 60, 600, 160),
      h: clampNumber(raw.h, 30, 240, 56)
    })
  }
  if (nodes.length === 0) return { error: 'card needs at least one node' }
  const edges = []
  for (const raw of Array.isArray(input.edges) ? input.edges : []) {
    if (raw === null || typeof raw !== 'object' || !seen.has(raw.from) || !seen.has(raw.to)) continue
    if (raw.from === raw.to) continue
    const points = Array.isArray(raw.points)
      ? raw.points
        .filter((point) => point !== null && typeof point === 'object')
        .slice(0, 64)
        .map((point) => ({ x: clampNumber(point.x, 0, 4000, 0), y: clampNumber(point.y, 0, 4000, 0) }))
      : []
    edges.push({ from: String(raw.from), to: String(raw.to), label: shortText(raw.label, 60), points })
  }
  const notes = []
  const rawNotes = Array.isArray(input.notes) ? input.notes : Array.isArray(previous?.notes) ? previous.notes : []
  for (const raw of rawNotes) {
    const body = shortText(raw?.text, 800)
    if (body === '') continue
    notes.push({
      id: sanitizeCardId(raw?.id) ?? `n${notes.length + 1}`,
      text: body,
      targets: Array.isArray(raw?.targets) ? raw.targets.filter((target) => seen.has(target)).slice(0, 20) : [],
      createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : new Date().toISOString()
    })
  }
  return {
    id,
    title: shortText(input.title ?? previous?.title, 80) || id,
    description: shortText(input.description ?? input.summary ?? previous?.description ?? previous?.summary, 400) || '',
    group: shortText(input.group ?? previous?.group, 24) || '架构',
    kind: CARD_KINDS.includes(input.kind) ? input.kind : previous?.kind ?? 'method',
    archived: previous?.archived === true,
    archivedAt: typeof previous?.archivedAt === 'string' ? previous.archivedAt : '',
    ...(previous?.retirement ? {retirement:previous.retirement} : {}),
    version: (previous?.version ?? 0) + 1,
    updatedAt: new Date().toISOString(),
    canvas: {
      width: clampNumber(input.canvas?.width, 320, 4000, 520),
      height: clampNumber(input.canvas?.height, 200, 4000, 300)
    },
    nodes,
    edges,
    notes
  }
}

/** Minimum breathing room between two node boxes, in canvas pixels. */
export const ARCH_NODE_GAP = 24

/**
 * Box metrics shared with the panel. The panel cannot import this module, so
 * `panel/client.js` mirrors this arithmetic exactly; keep the two in step or a
 * layout that checks clean here draws overlapped there.
 */
export const ARCH_NODE_TEXT = {
  fontSize: 14,
  padX: 12,
  minW: 96,
  maxW: 220,
  lineH: 18,
  minH: 42,
  descFont: 12.5,
  descLineH: 16,
  descGap: 3,
  descMaxLines: 3,
  badgeH: 16,
  badgeGap: 3
}

/** Approximate width of one label: CJK counts a full em, Latin 0.55 em. */
export function measureLabelWidth(label) {
  let width = 0
  for (const char of String(label ?? '')) width += /[\u3400-\u9fff]/.test(char) ? ARCH_NODE_TEXT.fontSize : ARCH_NODE_TEXT.fontSize * 0.55
  return width
}

/** Wrap text the way the panel draws it: CJK breaks per character, Latin per word. */
export function wrapArchText(value, limit, fontSize) {
  const widthOf = (text) => {
    let total = 0
    for (const char of String(text)) total += /[\u3400-\u9fff]/.test(char) ? fontSize : fontSize * 0.55
    return total
  }
  const words = []
  let buffer = ''
  for (const char of String(value ?? '')) {
    if (/[\u3400-\u9fff]/.test(char) || char === ' ') {
      if (buffer !== '') { words.push(buffer); buffer = '' }
      words.push(char)
    } else buffer += char
  }
  if (buffer !== '') words.push(buffer)
  const lines = []
  let line = ''
  let width = 0
  for (const word of words) {
    const advance = widthOf(word)
    if (word !== ' ' && width > 0 && width + advance > limit) {
      lines.push(line.trimEnd())
      line = ''
      width = 0
    }
    line += word
    width += advance
    while (width > limit && line.length > 1) {
      const chars = [...line]
      let keep = ''
      let used = 0
      for (const char of chars) {
        const size = /[\u3400-\u9fff]/.test(char) ? fontSize : fontSize * 0.55
        if (used + size > limit && keep !== '') break
        keep += char
        used += size
      }
      lines.push(keep.trimEnd())
      line = line.slice(keep.length)
      width = widthOf(line)
    }
  }
  lines.push(line.trimEnd())
  return lines.length === 0 ? [''] : lines
}

export function wrapNodeLabel(label, width = ARCH_NODE_TEXT.maxW - ARCH_NODE_TEXT.padX * 2) {
  return wrapArchText(label, Math.max(24, width), ARCH_NODE_TEXT.fontSize)
}

/** The box the panel draws for one node: width follows the label, height the wrapped lines. */
export function architectureNodeBox(node) {
  const label = String(node?.label ?? '')
  const w = Math.min(ARCH_NODE_TEXT.maxW, Math.max(ARCH_NODE_TEXT.minW, Math.ceil(measureLabelWidth(label) + ARCH_NODE_TEXT.padX * 2)))
  const lines = wrapNodeLabel(label, w - ARCH_NODE_TEXT.padX * 2)
  const description = String(node?.description ?? '').trim()
  const descriptionLines = description === ''
    ? []
    : wrapArchText(description, Math.max(24, w - ARCH_NODE_TEXT.padX * 2), ARCH_NODE_TEXT.descFont)
  const visible = Math.min(2, lines.length)
  const visibleDesc = Math.min(ARCH_NODE_TEXT.descMaxLines, descriptionLines.length)
  const descriptionHeight = visibleDesc === 0
    ? 0
    : visibleDesc * ARCH_NODE_TEXT.descLineH + ARCH_NODE_TEXT.descGap
  /* A kind badge row above two title lines, then up to three description lines. */
  return {
    w,
    h: Math.max(ARCH_NODE_TEXT.minH, visible * ARCH_NODE_TEXT.lineH + 14 + ARCH_NODE_TEXT.badgeH + ARCH_NODE_TEXT.badgeGap + descriptionHeight),
    lines,
    descriptionLines,
    descriptionTruncated: descriptionLines.length > ARCH_NODE_TEXT.descMaxLines
  }
}

/** Boxes sized from their labels, before any position is chosen. */
export function measuredBoxes(card) {
  return (Array.isArray(card?.nodes) ? card.nodes : []).map((node) => {
    const box = architectureNodeBox(node)
    return { id: String(node.id), label: String(node.label ?? ''), x: 0, y: 0, w: box.w, h: box.h }
  })
}

function segmentCrosses(a, b) {
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x)
  const d1 = cross(a.p1, a.p2, b.p1)
  const d2 = cross(a.p1, a.p2, b.p2)
  const d3 = cross(b.p1, b.p2, a.p1)
  const d4 = cross(b.p1, b.p2, a.p2)
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
}

/** Liang-Barsky: does the segment a-b touch the box? */
function segmentTouchesBox(a, b, box) {
  let low = 0
  let high = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const p = [-dx, dx, -dy, dy]
  const q = [a.x - box.x, box.x + box.w - a.x, a.y - box.y, box.y + box.h - a.y]
  for (let i = 0; i < 4; i += 1) {
    if (p[i] === 0) {
      if (q[i] < 0) return false
      continue
    }
    const ratio = q[i] / p[i]
    if (p[i] < 0) {
      if (ratio > high) return false
      if (ratio > low) low = ratio
    } else {
      if (ratio < low) return false
      if (ratio < high) high = ratio
    }
  }
  return high > low
}

/**
 * Geometry audit of a card: boxes that overlap or sit outside the canvas and
 * edges that cross. Returned as text-friendly issues so an agent can fix the
 * coordinates instead of guessing from a picture it cannot see.
 */
export function checkArchitectureCard(card) {
  const issues = []
  const laid = layoutArchitectureCard(card)
  const placed = new Map(laid.nodes.map((node) => [node.id, node]))
  const boxes = measuredBoxes(card).map((box) => {
    const node = placed.get(box.id)
    return { ...box, x: Number(node?.x) || 0, y: Number(node?.y) || 0 }
  })
  const byId = new Map(boxes.map((box) => [box.id, box]))
  const canvas = laid.canvas
  for (const box of boxes) {
    if (box.x < 0 || box.y < 0 || box.x + box.w > canvas.width || box.y + box.h > canvas.height) {
      const right = box.x + box.w
      const bottom = box.y + box.h
      issues.push({
        code: 'outside',
        nodes: [box.id],
        message: `"${box.id}" spans x ${box.x}-${right}, y ${box.y}-${bottom}, outside the ${canvas.width}x${canvas.height} canvas; move it inside or enlarge canvas.width/height.`
      })
    }
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      const a = boxes[i]
      const b = boxes[j]
      const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
      const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
      if (overlapX > -ARCH_NODE_GAP && overlapY > -ARCH_NODE_GAP) {
        const degree = overlapX > 0 && overlapY > 0 ? 'overlap' : 'too close'
        issues.push({
          code: overlapX > 0 && overlapY > 0 ? 'overlap' : 'tight',
          nodes: [a.id, b.id],
          message: `"${a.id}" and "${b.id}" ${degree}: keep at least ${ARCH_NODE_GAP} px between boxes.`
        })
      }
    }
  }
  const edges = Array.isArray(card?.edges) ? card.edges : []
  const segments = edges
    .filter((edge) => byId.has(edge.from) && byId.has(edge.to))
    .map((edge) => {
      const from = byId.get(edge.from)
      const to = byId.get(edge.to)
      return {
        from: edge.from,
        to: edge.to,
        p1: { x: from.x + from.w / 2, y: from.y + from.h / 2 },
        p2: { x: to.x + to.w / 2, y: to.y + to.h / 2 }
      }
    })
  for (let i = 0; i < segments.length; i += 1) {
    for (let j = i + 1; j < segments.length; j += 1) {
      const a = segments[i]
      const b = segments[j]
      if (a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to) continue
      if (segmentCrosses(a, b)) {
        issues.push({
          code: 'crossing',
          nodes: [a.from, a.to, b.from, b.to],
          message: `edges "${a.from}"->"${a.to}" and "${b.from}"->"${b.to}" cross; reorder the boxes or drop one edge.`
        })
      }
    }
  }
  for (const edge of laid.edges) {
    const points = Array.isArray(edge.points) ? edge.points : []
    for (const box of boxes) {
      if (box.id === edge.from || box.id === edge.to) continue
      const hit = points.some((point, index) => index > 0 && segmentTouchesBox(points[index - 1], point, box))
      if (!hit) continue
      issues.push({
        code: 'edge-node',
        nodes: [edge.from, edge.to, box.id],
        message: `edge "${edge.from}"->"${edge.to}" passes through node "${box.id}"; reorder the boxes or drop the edge.`
      })
      break
    }
  }
  return { ok: issues.length === 0, canvas, nodes: boxes.length, edges: edges.length, issues }
}

function buildDagreLayout(boxes, edges, rankdir) {
  const graph = new dagre.graphlib.Graph({ multigraph: true })
  graph.setGraph({
    rankdir,
    nodesep: 28,
    ranksep: 56,
    edgesep: 20,
    marginx: 24,
    marginy: 24,
    acyclicer: 'greedy',
    ranker: 'network-simplex'
  })
  graph.setDefaultEdgeLabel(() => ({}))
  for (const box of boxes) graph.setNode(box.id, { width: box.w, height: box.h })
  const records = edges.map((edge, index) => {
    const name = `edge-${index}`
    graph.setEdge(edge.from, edge.to, {}, name)
    return { edge, name }
  })
  dagre.layout(graph)
  const placed = new Map()
  for (const box of boxes) {
    const node = graph.node(box.id)
    placed.set(box.id, node === undefined
      ? { x: 0, y: 0 }
      : { x: Math.round(node.x - box.w / 2), y: Math.round(node.y - box.h / 2) })
  }
  const routed = records.map(({ edge, name }) => {
    const route = graph.edge({ v: edge.from, w: edge.to, name })
    const points = Array.isArray(route?.points)
      ? route.points.map((point) => ({ x: Math.round(point.x), y: Math.round(point.y) }))
      : []
    return { ...edge, points }
  })
  const info = graph.graph() || {}
  const right = Math.max(0, ...boxes.map((box) => (placed.get(box.id)?.x ?? 0) + box.w))
  const bottom = Math.max(0, ...boxes.map((box) => (placed.get(box.id)?.y ?? 0) + box.h))
  return {
    placed,
    edges: routed,
    canvas: {
      width: Math.min(4000, Math.max(320, Math.ceil(Math.max(Number(info.width) || 0, right + 24)))),
      height: Math.min(4000, Math.max(200, Math.ceil(Math.max(Number(info.height) || 0, bottom + 24))))
    }
  }
}

/**
 * Lay the card out as a left-to-right flow. Dagre reserves ranks and routes
 * long edges through dummy nodes. Left-to-right is the default because
 * architecture cards read in flow order; top-to-bottom is used only when it
 * keeps the nodes clearly more legible in the narrow sidebar. The panel draws
 * the stored coordinates and edge points unchanged, so running this after
 * adding or renaming nodes is what keeps a card legible.
 */
export function layoutArchitectureCard(card) {
  const boxes = measuredBoxes(card)
  const ids = new Set(boxes.map((box) => box.id))
  const edges = (Array.isArray(card?.edges) ? card.edges : []).filter((edge) => (
    edge.from !== edge.to && ids.has(edge.from) && ids.has(edge.to)
  ))
  const candidates = [
    { direction: 'LR', layout: buildDagreLayout(boxes, edges, 'LR') },
    { direction: 'TB', layout: buildDagreLayout(boxes, edges, 'TB') }
  ]
  /* The panel is wider than it is tall. Rank direction should maximise the
     scale the nodes reach once React Flow fits the canvas, not merely make the
     canvas close to some abstract aspect ratio: a tall chain becomes unreadably
     small in a short panel. */
  const viewport = { width: 520, height: 320 }
  const target = viewport.width / viewport.height
  const score = (candidate) => {
    const scale = Math.min(
      viewport.width / candidate.layout.canvas.width,
      viewport.height / candidate.layout.canvas.height
    )
    return scale - 0.01 * Math.abs(Math.log((candidate.layout.canvas.width / candidate.layout.canvas.height) / target))
  }
  /* A horizontal flow is the shared reading direction of these cards. A
     vertical layout must be clearly more legible before it replaces the
     default; a small scale difference is not enough reason to turn the
     diagram sideways. */
  const LR_PREFERENCE = 0.1
  const best = score(candidates[0]) + LR_PREFERENCE >= score(candidates[1])
    ? candidates[0]
    : candidates[1]
  const original = new Map((Array.isArray(card?.nodes) ? card.nodes : []).map((node) => [
    String(node.id),
    { x: finiteOr(node.x, 0), y: finiteOr(node.y, 0) }
  ]))
  const moved = []
  for (const box of boxes) {
    const point = best.layout.placed.get(box.id) ?? { x: 0, y: 0 }
    const before = original.get(box.id) ?? { x: 0, y: 0 }
    if (before.x !== point.x || before.y !== point.y) moved.push(box.id)
  }
  const nodes = boxes.map((box) => {
    const source = (Array.isArray(card?.nodes) ? card.nodes : []).find((node) => String(node.id) === box.id) ?? box
    const point = best.layout.placed.get(box.id) ?? { x: 0, y: 0 }
    return { ...source, x: point.x, y: point.y, w: box.w, h: box.h }
  })
  return { nodes, canvas: best.layout.canvas, moved, edges: best.layout.edges, direction: best.direction }
}

/** Re-lay the card and return the coordinates the panel draws. */
export function arrangeArchitectureCard(card) {
  return layoutArchitectureCard(card)
}

/** The boxes the panel actually draws: measured sizes at their laid-out positions. */
export function architectureBoxes(card) {
  const laid = layoutArchitectureCard(card)
  const placed = new Map(laid.nodes.map((node) => [node.id, node]))
  return measuredBoxes(card).map((box) => {
    const node = placed.get(box.id)
    return { ...box, x: Number(node?.x) || 0, y: Number(node?.y) || 0 }
  })
}

export function listArchitectureCards(root) {
  const dir = architectureDir(root)
  let names = []
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  } catch {
    return []
  }
  const cards = []
  for (const name of names) {
    const id = name.slice(0, -5)
    if (sanitizeCardId(id) === undefined) continue
    const card = readArchitectureCard(root, id)
    if (card !== undefined) cards.push(card)
  }
  return cards
}

export function saveArchitectureCard(root, input, expectedVersion) {
  const id = sanitizeCardId(input?.id)
  if (id === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
  const previous = readArchitectureCard(root, id)
  if (expectedVersion !== undefined && expectedVersion !== null) {
    const current = previous?.version ?? 0
    if (current !== Number(expectedVersion)) {
      return { error: `version conflict: card "${id}" is at v${current}, reload before saving` }
    }
  }
  const overflow = overlongDescriptions(input, previous)
  if (overflow.length > 0) {
    return { error: `${overflow.join('; ')}. Keep descriptions to ${ARCH_DESC_MAX} characters and move longer detail into notes.` }
  }
  if (previous === undefined && activeArchitectureCount(root) >= ARCH_ACTIVE_MAX) {
    return { error: `Active architecture card limit reached (${ARCH_ACTIVE_MAX}). Archive an obsolete card with research_architecture op=archive before creating another.` }
  }
  const normalized = normalizeArchitectureCard({ ...input, id }, previous)
  if (normalized.error !== undefined) return normalized
  const laid = layoutArchitectureCard(normalized)
  const next = {
    ...normalized,
    nodes: laid.nodes,
    edges: laid.edges,
    canvas: laid.canvas
  }
  const dir = architectureDir(root)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `${id}.json`)
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return next
}

function readTextFile(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

function planSummary(text) {
  const pick = (key) => {
    const match = text.match(new RegExp(`^\\s*-?\\s*${key}\\s*:\\s*(.*)$`, 'm'))
    return match === null ? '' : match[1].trim()
  }
  return {
    objective: pick('objective'),
    milestone: pick('milestone'),
    active: pick('active'),
    blocked: pick('blocked'),
    next: pick('next')
  }
}

function indexRows(text) {
  const rows = []
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) continue
    const cells = trimmed.split('|').map((cell) => cell.trim())
    if (cells.length < 5) continue
    if (cells.every((cell) => cell === '' || /^-{2,}$/.test(cell))) continue
    if (cells[1] === 'id' || cells[1] === 'ID') continue
    rows.push({
      id: cells[1],
      title: cells[2],
      owner: cells[3],
      status: cells[4] ?? '',
      updated: cells[5] ?? '',
      next: cells[6] ?? ''
    })
  }
  return rows.filter((row) => row.id !== '').slice(0, 40)
}

function validRunId(value) {
  const id = String(value ?? '')
  return /^[A-Za-z0-9_-][A-Za-z0-9._-]*$/.test(id) ? id : ''
}

/**
 * Read an instant a caller reports for a run, so a launch the tool did not
 * witness (a scheduled supervisor, a host restart) can carry its real time
 * instead of the call's clock. An absent value means "use now"; only the
 * shape and the future are checked here, and the caller compares the two
 * instants it ends up with.
 */
function parseRunInstant(value, label) {
  if (value === undefined || value === null || value === '') return {}
  if (typeof value !== 'string') return { error: `${label} must be an ISO 8601 timestamp` }
  const at = Date.parse(value)
  if (Number.isNaN(at)) return { error: `${label} must be an ISO 8601 timestamp, got "${value}"` }
  if (at > Date.now() + 60 * 1000) return { error: `${label} is in the future` }
  return { at }
}

function writeRunManifest(root, id, manifest) {
  const dir = path.join(root, 'runs', id)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'manifest.json')
  const temp = `${file}.tmp-${process.pid}`
  fs.writeFileSync(temp, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return { ok: true, run: id }
}

function readRunManifest(root, id) {
  if (!validRunId(id)) return undefined
  const file = path.join(root, 'runs', id, 'manifest.json')
  const text = readTextFile(file)
  if (text === '') return undefined
  try {
    const parsed = JSON.parse(text)
    return parsed !== null && typeof parsed === 'object' ? parsed : undefined
  } catch {
    return undefined
  }
}

export function registerRun(root, input = {}) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  if (readRunManifest(root, id) !== undefined) return { error: `run "${id}" already exists` }
  const plan = registration(input, readPolicy(root))
  if (plan.error) return plan
  const binding = runArchitectures(root, input.architectures, true)
  if (binding.error) return binding
  if (input.architectures !== undefined) plan.architectureRefs = binding.architectureRefs
  for (const dep of plan.dependsOn) {
    if (typeof dep !== 'string' || !readRunManifest(root, dep)) return { error: 'Unknown dependency; register predecessors first.' }
  }
  const settings = readExperimentSettings(root)
  const auto = settings.approval === 'auto'
  const now = new Date().toISOString()
  const manifest = {
    ...plan,
    // Older direct callers supply only the original lifecycle fields.
    pipelineVersion: input.op === 'register' || plan.architectureRefs || plan.resource || Object.keys(pipelineParams).some(k => input[k] !== undefined) ? 2 : 1,
    run: id,
    status: auto ? 'approved' : 'awaiting_approval',
    state: auto ? 'approved' : 'awaiting_approval',
    question: String(input.question ?? ''),
    hypothesis: String(input.hypothesis ?? ''),
    decisionRule: String(input.decisionRule ?? ''),
    seeds: String(input.seeds ?? ''),
    budget: String(input.budget ?? ''),
    createdAt: now,
    approval: auto ? { state: 'auto', at: now, by: 'policy' } : { state: 'pending' }
  }
  writeRunManifest(root, id, manifest)
  return { run: id, state: manifest.state, approval: manifest.approval.state, ...(plan.architectureRefs ? binding : {}) }
}

export function prepareRun(root, input = {}) {
  const id = validRunId(input.run)
  const manifest = readRunManifest(root, id)
  if (!manifest) return { error: 'Unknown experiment' }
  const state = deriveRunState(manifest, readExperimentSettings(root))
  if (!isOpenRunState(state)) return { error: `Cannot prepare ${state} experiment` }
  if (state === 'running' && [...checks,'blocker','architectures'].some(key => input[key] !== undefined)) return {error:'A running experiment may update only eta and owner'}
  const previousRefs = manifest.architectureRefs
  const rebind = input.architectures !== undefined
  if (state !== 'running') {
    const binding = runArchitectures(root, rebind ? input.architectures : previousRefs, rebind)
    if (binding.error) return binding
    if (rebind) {
      if (JSON.stringify(previousRefs) !== JSON.stringify(binding.architectureRefs)) manifest.reviewReady = false
      manifest.architectureRefs = binding.architectureRefs
    }
  }
  for (const key of [...checks,'owner','eta','blocker']) {
    if (input[key] !== undefined) manifest[key] = input[key]
  }
  manifest.prepared = checks.every(key => manifest[key] === true) && !String(manifest.blocker ?? '').trim()
  writeRunManifest(root,id,manifest)
  if (rebind && Array.isArray(previousRefs)) return {...manifest,...finishPendingArchives(root, previousRefs)}
  return manifest
}

export function checkStop(root, input = {}) {
  const manifest = readRunManifest(root, validRunId(input.run))
  if (!manifest || deriveRunState(manifest, readExperimentSettings(root)) !== 'running') return {error:'Only running experiments can be checked for termination'}
  return stopAssessment(manifest,input)
}

export function startRun(root, input = {}, checkOnly = false) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  const manifest = readRunManifest(root, id)
  if (manifest === undefined) return { error: `run "${id}" has no manifest; register it first` }
  const settings = readExperimentSettings(root)
  const state = deriveRunState(manifest, settings)
  if (state === 'running') return { error: `run "${id}" is already running` }
  if (TERMINAL_RUN_STATES.has(state)) return { error: `run "${id}" is already ${state}` }
  const reported = parseRunInstant(input.startedAt, 'startedAt')
  if (reported.error !== undefined) return { error: reported.error }
  const approval = typeof manifest.approval === 'object' && manifest.approval !== null ? manifest.approval.state : ''
  if (!hasApproval(manifest, settings)) {
    return { error: `run "${id}" is ${state}; it needs the user's approval before it can start` }
  }
  if (state !== 'approved') return {error:`run "${id}" is ${state}; it needs approval`}
  const binding = runArchitectures(root, manifest.architectureRefs)
  if (binding.error) return binding
  let launchWarning = ''
  if (readPolicy(root).error) return {error:'Recover project policy before launching.'}
  if (manifest.pipelineVersion === 2 || manifest.architectureRefs || manifest.resource || manifest.dependsOn?.length || manifest.blocker || checks.some(key => key in manifest)) {
    const plan = pipelineFields(manifest)
    if (!plan.prepared) return {error:'Run is not prepared. Complete code, config, launcher and required review.'}
    for (const dep of plan.dependsOn) {
      const prior = readRunManifest(root,dep)
      if (!prior || deriveRunState(prior,settings) !== 'completed') return {error:`Unmet dependency: ${dep}`}
    }
    if (plan.resource) {
      const row = buildPanelState(root).pipeline.resources.find(r => r.resource === plan.resource)
      if (row?.running) launchWarning = `Resource occupied: ${plan.resource}`
      else if (row?.dispatch !== id) launchWarning = `Not next for ${plan.resource}; check queue: ${row?.dispatch || 'none'}`
      if (launchWarning && (checkOnly || input.reconcile !== true || reported.at === undefined || !input.evidence?.trim())) return {error:launchWarning}
    }
  }
  if (checkOnly) return {run:id,allowed:true}
  const recorded = typeof manifest.startedAt === 'string' && !Number.isNaN(Date.parse(manifest.startedAt)) ? manifest.startedAt : ''
  const startedAt = reported.at !== undefined ? new Date(reported.at).toISOString() : recorded !== '' ? recorded : new Date().toISOString()
  const next = { ...manifest, state: 'running', status: 'running', startedAt }
  if (launchWarning) Object.assign(next, {launchWarning, launchEvidence:input.evidence})
  if (reported.at !== undefined) next.startedAtSource = 'reported'
  else if (typeof manifest.startedAtSource !== 'string' || manifest.startedAtSource === '') next.startedAtSource = 'tool'
  if (approval === 'auto') next.approval = { ...(manifest.approval ?? {}), state: 'auto' }
  writeRunManifest(root, id, next)
  return { run: id, state: 'running', startedAt, ...(launchWarning ? {launchWarning} : {}) }
}

export function finishRun(root, input = {}) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  const state = String(input.state ?? '')
  if (!['completed', 'stopped', 'failed'].includes(state)) {
    return { error: 'state must be completed, stopped or failed' }
  }
  const manifest = readRunManifest(root, id)
  if (manifest === undefined) return { error: `run "${id}" has no manifest` }
  const settings = readExperimentSettings(root)
  const current = deriveRunState(manifest, settings)
  if (TERMINAL_RUN_STATES.has(current)) return { error: `run "${id}" is already ${current}` }
  const reportedStart = parseRunInstant(input.startedAt, 'startedAt')
  if (reportedStart.error !== undefined) return { error: reportedStart.error }
  const reportedEnd = parseRunInstant(input.finishedAt, 'finishedAt')
  if (reportedEnd.error !== undefined) return { error: reportedEnd.error }
  const recorded = typeof manifest.startedAt === 'string' && !Number.isNaN(Date.parse(manifest.startedAt)) ? Date.parse(manifest.startedAt) : NaN
  const startedMs = reportedStart.at !== undefined ? reportedStart.at : recorded
  const finishedMs = reportedEnd.at !== undefined ? reportedEnd.at : Date.now()
  if (!Number.isNaN(startedMs) && finishedMs < startedMs) {
    return { error: `run "${id}": finishedAt is before startedAt` }
  }
  if (state === 'completed' && Number.isNaN(startedMs)) {
    return { error: `run "${id}" has no recorded start; pass startedAt from the launcher log, or close it as stopped` }
  }
  const finishedAt = new Date(finishedMs).toISOString()
  const stop = state === 'stopped' && !Number.isNaN(startedMs) ? stopAssessment({...manifest,startedAt:new Date(startedMs).toISOString()},input,finishedMs) : null
  const next = {
    ...manifest,
    ...(stop ? {stopKind:input.stopKind ?? 'unverified', stopWarning:stop.error ?? ''} : {}),
    state,
    status: state,
    finishedAt,
    reason: String(input.reason ?? ''),
    evidence: String(input.evidence ?? '')
  }
  if (reportedStart.at !== undefined) {
    next.startedAt = new Date(reportedStart.at).toISOString()
    next.startedAtSource = 'reported'
  }
  next.finishedAtSource = reportedEnd.at !== undefined ? 'reported' : 'tool'
  writeRunManifest(root, id, next)
  return { run: id, state, finishedAt, ...finishPendingArchives(root,next.architectureRefs), ...(next.stopWarning ? {stopWarning:next.stopWarning} : {}) }
}

/**
 * Withdraw a run that has not started (planned, awaiting approval or approved
 * not started). The manifest stays on disk as finished history, leaves the
 * open queue, refuses every later launch, and releases its pinned
 * architectures like a rejected approval. A record with a real start is
 * closed through finish instead.
 */
export function cancelRun(root, input = {}) {
  const id = validRunId(input.run)
  if (id === '') return { error: 'run id must match [A-Za-z0-9._-]' }
  const manifest = readRunManifest(root, id)
  if (manifest === undefined) return { error: `run "${id}" has no manifest` }
  const state = deriveRunState(manifest, readExperimentSettings(root))
  if (TERMINAL_RUN_STATES.has(state)) return { error: `run "${id}" is already ${state}` }
  if (!CANCELABLE_RUN_STATES.includes(state)) {
    return { error: `run "${id}" is running; record its actual outcome with finish instead` }
  }
  if (typeof manifest.startedAt === 'string' && !Number.isNaN(Date.parse(manifest.startedAt))) {
    return { error: `run "${id}" has a recorded start; record its actual outcome instead` }
  }
  const at = new Date().toISOString()
  const by = typeof input.by === 'string' && input.by.trim() !== '' ? input.by.trim().slice(0, 40) : 'user'
  const previous = typeof manifest.approval === 'object' && manifest.approval !== null ? manifest.approval : {}
  const next = {
    ...manifest,
    state: 'canceled',
    status: 'canceled',
    canceledAt: at,
    canceledBy: by,
    reason: String(input.reason ?? ''),
    approval: {
      ...previous,
      state: 'revoked',
      at,
      by,
      previousState: typeof previous.state === 'string' ? previous.state : ''
    }
  }
  writeRunManifest(root, id, next)
  return { run: id, state: 'canceled', approval: 'revoked', canceledAt: at, ...finishPendingArchives(root, next.architectureRefs) }
}

export function setRunApproval(root, runId, decision) {
  const id = String(runId ?? '')
  if (!/^[A-Za-z0-9._-]+$/.test(id) || id === '.' || id === '..') return { error: 'invalid run id' }
  const file = path.join(root, 'runs', id, 'manifest.json')
  const current = readTextFile(file)
  if (current === '') return { error: `run "${id}" has no manifest` }
  let parsed
  try {
    parsed = JSON.parse(current)
  } catch {
    return { error: `run "${id}" has an unreadable manifest` }
  }
  if (parsed === null || typeof parsed !== 'object') return { error: `run "${id}" has an unreadable manifest` }
  const settings = readExperimentSettings(root)
  const derived = deriveRunState(parsed, settings)
  if (decision === 'rejected' && derived === 'running') return {error:'Cannot reject a running experiment. Record its actual outcome instead.'}
  if (TERMINAL_RUN_STATES.has(derived)) {
    return { error: `run "${id}" is already ${derived}; its approval can no longer change` }
  }
  const lifecycle =
    decision === 'rejected'
      ? 'rejected'
      : derived === 'awaiting_approval' || derived === 'planned' || derived === 'approved'
        ? 'approved'
        : derived
  const next = {
    ...parsed,
    state: lifecycle,
    status: lifecycle,
    approval: { state: decision, at: new Date().toISOString(), by: 'user' }
  }
  const temp = `${file}.tmp-${process.pid}`
  fs.writeFileSync(temp, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return {
    ok: true,
    run: id,
    state: lifecycle,
    approval: decision,
    ...(decision === 'rejected' ? finishPendingArchives(root,next.architectureRefs) : {})
  }
}

/**
 * The `dsh-resource://file/session/<id>/<path>` address of an absolute path.
 * Only a session-scoped address is openable: the right sidebar's file preview
 * claims nothing else, so an `absolute` address would throw at the click. The
 * host reads the path against that session, and a workspace file read accepts
 * an absolute path, so the address keeps naming the same file.
 */
export function sessionFileResourceAddress(sessionId, absolute) {
  const id = String(sessionId ?? '')
  if (id === '') return ''
  const normalized = String(absolute).replace(/\\/g, '/').replace(/^(?:\.\/)+/, '')
  const encoded = normalized
    .split('/')
    .map((segment) => encodeURIComponent(segment).replace(/%3A/gi, ':'))
    .join('/')
  return `dsh-resource://file/session/${encodeURIComponent(id).replace(/%3A/gi, ':')}/${encoded}`
}

export function zoteroItemUrl(key) {
  return `zotero://select/library/items/${String(key ?? '').toUpperCase()}`
}

export function isZoteroItemKey(key) {
  return /^[A-Z0-9]{8}$/.test(String(key ?? '').toUpperCase())
}

function findOnPath(name) {
  const raw = String(process.env.PATH ?? '')
  for (const dir of raw.split(path.delimiter)) {
    if (dir.length === 0) continue
    const candidate = path.join(dir, name)
    try {
      if (fs.statSync(candidate).isFile()) return candidate
    } catch (error) {
      // not in this directory
    }
  }
  return ''
}

/**
 * The command that hands a URL or a file to the desktop without a console
 * window. `cmd /c start` flashes a console on Windows because a detached
 * console child allocates one; rundll32 is a GUI-subsystem process and runs
 * the same ShellExecute path. Linux needs xdg-open or gio on PATH.
 */
export function systemOpenCommand(target) {
  const value = String(target ?? '')
  if (value.length === 0) return undefined
  if (process.platform === 'win32') {
    const rundll = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'rundll32.exe')
    return [fs.existsSync(rundll) ? rundll : 'rundll32.exe', ['url.dll,FileProtocolHandler', value]]
  }
  if (process.platform === 'darwin') return ['open', [value]]
  const xdg = findOnPath('xdg-open')
  if (xdg !== '') return [xdg, [value]]
  const gio = findOnPath('gio')
  if (gio !== '') return [gio, ['open', value]]
  return undefined
}

function launchSystem(target, spawn) {
  const command = systemOpenCommand(target)
  if (command === undefined) return { ok: false, error: 'no system opener is available (needs xdg-open or gio)' }
  try {
    const child = spawn(command[0], command[1], { detached: true, stdio: 'ignore', windowsHide: true })
    if (child !== null && typeof child.unref === 'function') child.unref()
    return { ok: true }
  } catch (error) {
    return { ok: false, error: error.message }
  }
}

/**
 * Hand a `zotero://` link to the desktop, because a web page cannot follow a
 * custom scheme on its own: Electron's window-open handler and the browser tab
 * both refuse it. The URL is fixed by the item key, never taken from the body.
 */
export function openZoteroItem(key, spawn = spawnProcess) {
  const url = zoteroItemUrl(key)
  const launched = launchSystem(url, spawn)
  if (launched.ok === false) return { ok: false, url, error: `cannot hand the Zotero link to the system: ${launched.error}` }
  return { ok: true, url }
}

/*
 * Formats the right sidebar cannot show: media, archives, compiled objects,
 * fonts, disk images and databases, Office formats no renderer claims, image
 * formats without a viewer, and the binary artifacts of a training run. Each
 * has no renderer and its bytes are never readable text, so the preview would
 * either show an unsupported empty state or render the bytes as garbage: the
 * click hands these to the OS instead. PDF, Office, plain text, source code,
 * HTML, Markdown, CSV/TSV and the common image formats all have a viewer there
 * and are opened as sidebar tabs.
 */
const NATIVE_OPEN_EXTENSIONS = new Set([
  // video
  ".mp4", ".mov", ".avi", ".mkv", ".webm", ".flv", ".wmv", ".m4v",
  // audio
  ".mp3", ".wav", ".flac", ".ogg", ".m4a", ".aac", ".wma", ".opus",
  // archives
  ".zip", ".gz", ".tgz", ".bz2", ".xz", ".zst", ".7z", ".rar", ".tar", ".jar", ".epub",
  // office and page formats with no renderer; `.key` stays out, because it
  // collides with key and credential files that are readable text
  ".odt", ".ods", ".odp", ".pages", ".numbers",
  // compiled objects and executables
  ".exe", ".dll", ".so", ".dylib", ".bin", ".o", ".class", ".pyc", ".wasm",
  // fonts
  ".ttf", ".otf", ".woff", ".woff2", ".eot",
  // disk images and databases
  ".dmg", ".iso", ".img", ".sqlite", ".db",
  // image and design formats without a viewer
  ".psd", ".ai", ".sketch", ".tiff", ".tif", ".heic", ".heif", ".avif",
  // run artifacts and columnar or pickled data
  ".pt", ".pth", ".ckpt", ".safetensors", ".onnx", ".h5", ".hdf5", ".mat",
  ".npy", ".npz", ".pkl", ".pickle", ".joblib", ".sav", ".parquet", ".feather",
  ".arrow", ".avro"
])

export function deliveryNeedsNativeOpen(filePath) {
  return NATIVE_OPEN_EXTENSIONS.has(path.extname(String(filePath ?? "")).toLowerCase())
}

/**
 * Open a delivered file with the OS default application. That is the fallback
 * for a file the right sidebar cannot preview (an archive or a media file) and
 * for a click whose tab could not be opened. Only a file inside the project is
 * opened, and the path comes from the project worklog rather than the caller.
 */
export function openProjectFile(root, target, spawn = spawnProcess) {
  const abs = path.resolve(root, String(target ?? ""))
  const rel = path.relative(root, abs)
  const inside = rel.length > 0 && !rel.startsWith("..") && !path.isAbsolute(rel)
  if (inside === false) return { ok: false, error: "the file must be inside the project" }
  if (fs.existsSync(abs) === false) return { ok: false, error: "file not found" }
  try {
    if (fs.statSync(abs).isFile() === false) return { ok: false, error: "not a file" }
  } catch (error) {
    return { ok: false, error: `cannot read the file: ${error.message}` }
  }
  const launched = launchSystem(abs, spawn)
  if (launched.ok === false) return { ok: false, error: `cannot start the default application: ${launched.error}` }
  return { ok: true, path: rel.split(path.sep).join("/") }
}

export function worklogItem(root, id) {
  const item = readItem(root, id)
  if (item === undefined) return { error: `no work item "${String(id)}"` }
  return { item: { ...item } }
}

const FOLDED_SECTIONS = ['team', 'arch', 'cards', 'runs', 'literature', 'activity']
const LITERATURE_CATEGORY_ID_LIMIT = 60

/* Folded sections are a display preference for this machine: one file under
 * ~/.dsh, shared by every project, so a restart or a new web port keeps it. */
export function panelUiFile() {
  return path.join(os.homedir(), '.dsh', 'research-team', 'panel-ui.json')
}

/* Literature categories are folded by default, so the file stores the ones the
 * reader opened. Only true flags count; a renamed or removed category simply
 * never matches again and stays out of the way. */
function readLiteratureOpen(value) {
  const open = {}
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return open
  for (const id of Object.keys(value)) {
    if (value[id] !== true) continue
    const key = String(id).trim()
    if (key === '' || key.length > LITERATURE_CATEGORY_ID_LIMIT || key === '__proto__') continue
    open[key] = true
  }
  return open
}

export function readPanelUi(options = {}) {
  const file = options.file || panelUiFile()
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    const folded = {}
    for (const name of FOLDED_SECTIONS) {
      if (parsed?.folded?.[name] === true) folded[name] = true
    }
    return { folded, literatureOpen: readLiteratureOpen(parsed?.literatureOpen) }
  } catch (error) {
    return { folded: {}, literatureOpen: {} }
  }
}

export function writePanelUi(patch, options = {}) {
  const file = options.file || panelUiFile()
  const current = readPanelUi({ file })
  const folded = { ...current.folded }
  if (patch?.folded !== undefined) {
    for (const name of FOLDED_SECTIONS) {
      if (patch.folded?.[name] === true) folded[name] = true
      else delete folded[name]
    }
  }
  const literatureOpen = patch?.literatureOpen === undefined
    ? current.literatureOpen
    : readLiteratureOpen(patch.literatureOpen)
  const stored = { folded }
  if (Object.keys(literatureOpen).length > 0) stored.literatureOpen = literatureOpen
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temporary = `${file}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(stored, null, 2)}\n`, 'utf8')
  fs.renameSync(temporary, file)
  return { folded, literatureOpen }
}

export function buildPanelState(root, options = {}) {
  const panelUi = readPanelUi(options.uiFile ? { file: options.uiFile } : {})
  const worklogPlan = readPlan(root)
  const plan = {
    objective: worklogPlan.objective,
    milestone: worklogPlan.milestone,
    active: 'none',
    blocked: 'none',
    next: worklogPlan.next
  }
  const items = listItems(root)
  const statusRank = { blocked: 0, in_review: 1, in_progress: 2, todo: 3, done: 4, canceled: 5 }
  const ordered = [...items].sort((a, b) => {
    const rank = (statusRank[a.status] ?? 9) - (statusRank[b.status] ?? 9)
    return rank !== 0 ? rank : String(b.updated ?? '').localeCompare(String(a.updated ?? ''))
  })
  const finished = ordered.filter((item) => item.status === 'done' || item.status === 'canceled')
  const cards = ordered.map((item) => ({
    id: item.id,
    title: item.title,
    owner: item.owner,
    status: item.status,
    updated: item.updated,
    next: item.next,
    blocked: item.blocked,
    reason: item.reason,
    summary: item.summary,
    kind: item.kind,
    parent: item.parent,
    created: item.created,
    evidenceCount: Array.isArray(item.evidence) ? item.evidence.length : 0,
    checklistTotal: Array.isArray(item.checklist) ? item.checklist.length : 0,
    checklistDone: Array.isArray(item.checklist) ? item.checklist.filter((entry) => entry.done === true).length : 0,
    architectures: Array.isArray(item.architectures) ? item.architectures : [],
    deliverables: Array.isArray(item.deliverables)
      ? item.deliverables.map((file) => {
          const label = file.label || file.path || file.url
          if (typeof file.url === 'string' && /^https?:\/\//i.test(file.url)) {
            return { label, url: file.url, path: '', kind: 'url', exists: true }
          }
          const abs = path.resolve(root, String(file.path || ''))
          const rel = path.relative(root, abs)
          const inside = rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
          const exists = inside && fs.existsSync(abs)
          /* The preview needs a session-scoped address; without a session the
             panel falls back to handing the file to the host. */
          const address = exists ? sessionFileResourceAddress(options.sessionId, abs) : ''
          return {
            label,
            path: file.path,
            kind: 'file',
            exists,
            native: deliveryNeedsNativeOpen(abs),
            address,
            url: exists ? pathToFileURL(abs).href : ''
          }
        }).slice(0, 10)
      : []
  }))
  const team = typeof options.team === 'function' ? options.team(items) : []

  const activeItems = items.filter((item) => item.status === 'in_progress' || item.status === 'in_review')
  const blockedItems = items.filter((item) => item.status === 'blocked')
  if (activeItems.length > 0) plan.active = activeItems.map((item) => item.id).join(', ')
  if (blockedItems.length > 0) plan.blocked = blockedItems.map((item) => item.id).join(', ')
  const designs = []
  try {
    const dir = path.join(root, 'docs', 'design')
    for (const name of fs.readdirSync(dir).filter((entry) => entry.endsWith('.md')).sort()) {
      const file = path.join(dir, name)
      const question = readTextFile(file).match(/##+\s*Question\s*\n+([^\n]+)/i)
      designs.push({
        name,
        updated: fs.statSync(file).mtime.toISOString(),
        question: question === null ? '' : question[1].trim().slice(0, 160)
      })
    }
  } catch {}
  const settings = readExperimentSettings(root)
  const now = Date.now()
  const runs = []
  try {
    const dir = path.join(root, 'runs')
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      // Only a directory holding a manifest is an experiment line. Loose files,
      // dotfiles and side directories belong to the project, not to a run.
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue
      const name = entry.name
      const manifestPath = path.join(dir, name, 'manifest.json')
      const manifest = readTextFile(manifestPath)
      if (manifest === '') continue
      let parsed = {}
      try {
        parsed = JSON.parse(manifest)
      } catch { continue }
      if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) continue
      // A manifest without startedAt is a run this tool never saw start. The
      // file's mtime says when the record was written, not when training
      // began, so it is not a substitute: the panel shows no duration until a
      // real start time is recorded.
      const startedMs = typeof parsed.startedAt === 'string' ? Date.parse(parsed.startedAt) : NaN
      const finishedMs = typeof parsed.finishedAt === 'string' ? Date.parse(parsed.finishedAt) : NaN
      const createdMs = typeof parsed.createdAt === 'string' ? Date.parse(parsed.createdAt) : NaN
      const canceledMs = typeof parsed.canceledAt === 'string' ? Date.parse(parsed.canceledAt) : NaN
      const status = typeof parsed.status === 'string' ? parsed.status : ''
      const state = deriveRunState(parsed, settings)
      const running = state === 'running'
      const measured = running ? now : finishedMs
      let approval
      if (typeof parsed.approval === 'object' && parsed.approval !== null && typeof parsed.approval.state === 'string') {
        approval = parsed.approval.state
      } else {
        approval = settings.approval === 'auto' ? 'auto' : 'pending'
      }
      const text = (value, limit) => (typeof value === 'string' ? value.slice(0, limit) : '')
      runs.push({
        name,
        ...pipelineFields(parsed, settings, isOpenRunState(state) && !running ? root : undefined),
        architectureRefs: Array.isArray(parsed.architectureRefs) ? parsed.architectureRefs : [],
        launchWarning: text(parsed.launchWarning, 300),
        status,
        state,
        reason: text(parsed.reason, 300),
        question: text(parsed.question, 300),
        hypothesis: text(parsed.hypothesis, 300),
        decisionRule: text(parsed.decisionRule, 300),
        evidence: text(parsed.evidence, 300),
        seeds: typeof parsed.seeds === 'string' ? parsed.seeds : '',
        budget: typeof parsed.budget === 'string' ? parsed.budget : '',
        createdAt: Number.isNaN(createdMs) ? '' : new Date(createdMs).toISOString(),
        startedAt: Number.isNaN(startedMs) ? '' : new Date(startedMs).toISOString(),
        finishedAt: Number.isNaN(finishedMs) ? '' : new Date(finishedMs).toISOString(),
        canceledAt: Number.isNaN(canceledMs) ? '' : new Date(canceledMs).toISOString(),
        elapsedMs: Number.isNaN(startedMs) || Number.isNaN(measured) ? 0 : Math.max(0, measured - startedMs),
        running,
        approval
      })
    }
  } catch {}
  const selectedRuns = selectRuns(runs)
  const policy = readPolicy(root)
  return {
    policy,
    runtimeInfo: {protocol:2, stale:loadedStamp !== moduleStamp()},
    pipeline: summarizePipeline(runs,policy,now),
    root,
    team,
    folded: panelUi.folded,
    literatureOpen: panelUi.literatureOpen,
    worklog: plan,
    activity: listActivity(root, 30),
    cards,
    itemsTotal: items.length,
    finishedItems: finished.length,
    runs: selectedRuns.runs,
    ...selectedRuns.meta,
    experimentSettings: settings,
    decisionMode: readWorklogSettings(root).blockedMode,
    autoArchiveArchitectures: autoArchiveEnabled(root),
    designs: designs.slice(0, 12),
    architectures: listArchitectureCards(root).map((card) => {
      const laid = layoutArchitectureCard(card)
      return { ...card, nodes: laid.nodes, edges: laid.edges, canvas: laid.canvas }
    })
  }
}

function jsonResponse(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify(value))
}

function trustedRequest(req) {
  const origin = req.headers === undefined ? undefined : req.headers.origin
  if (typeof origin !== 'string' || origin === '') return true
  try {
    const parsed = new URL(origin)
    const host = req.headers === undefined ? undefined : req.headers.host
    if (typeof host === 'string' && parsed.host === host) return true
    return ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(parsed.hostname)
  } catch {
    return false
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > ARCH_MAX_BODY) {
        reject(new Error('body is too large'))
        req.destroy()
        return
      }
      chunks.push(Buffer.from(chunk))
    })
    req.on('end', () => {
      try {
        resolve(chunks.length === 0 ? {} : JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

async function projectRootOf(ctx, exec) {
  const cwd = exec?.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd.length === 0) return undefined
  const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
  return workspaceDirectory(ctx, workspace) ?? cwd
}

/**
 * The session's working directory, without requiring a live Agent: a restored
 * session is a prepared observation the query service can read from disk.
 */
async function sessionCwd(ctx, sessionId) {
  try {
    const agent = await Promise.resolve(ctx.agents?.get?.(sessionId))
    const cwd = agent?.session?.header?.cwd
    if (typeof cwd === 'string' && cwd !== '') return cwd
  } catch {
    /* fall through to the persisted header */
  }
  try {
    const opened = await Promise.resolve(ctx.sessions?.get?.(sessionId))
    const cwd = opened?.header?.cwd ?? opened?.session?.header?.cwd
    if (typeof cwd === 'string' && cwd !== '') return cwd
  } catch {
    /* fall through to the query service */
  }
  try {
    const observation = await ctx.sessionQuery?.observeSession?.(sessionId)
    if (observation === undefined || observation === null) return undefined
    try {
      const cwd = observation.header?.cwd
      return typeof cwd === 'string' && cwd !== '' ? cwd : undefined
    } finally {
      try {
        if (typeof observation[Symbol.dispose] === 'function') observation[Symbol.dispose]()
        else if (typeof observation.dispose === 'function') observation.dispose()
      } catch {
        /* releasing the observation is best effort */
      }
    }
  } catch {
    return undefined
  }
}

async function sessionProjectRoot(ctx, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') return undefined
  try {
    const owner = await workspaceOfSession(ctx, sessionId, undefined)
    const ownedDirectory = workspaceDirectory(ctx, owner)
    if (ownedDirectory !== undefined) return ownedDirectory
    const cwd = await sessionCwd(ctx, sessionId)
    if (typeof cwd !== 'string' || cwd === '') return undefined
    const fallback = workspaceDirectory(ctx, await workspaceOfSession(ctx, sessionId, cwd))
    if (fallback !== undefined) return fallback
    return cwd
  } catch {
    return undefined
  }
}

export function renderArchitecture(value, args) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return [{ type: 'text', text: 'No architecture cards yet.' }]
    const lines = [value.map((card) => `${card.id} v${card.version}  [${card.group || '架构'}] ${card.title}${card.archived === true ? ' [archived]' : ''} (${card.nodes.length} nodes, ${card.notes.length} notes)`).join(NL)]
    const hint = architectureArchiveHint(value.filter((card) => card.archived !== true).length)
    if (hint !== '') lines.push(hint)
    return [{ type: 'text', text: lines.join(NL) }]
  }
  if (value.removed === true) {
    return [{ type: 'text', text: `Removed architecture card "${value.id}".` }]
  }
  if (args.op === 'check' || (Array.isArray(value.issues) && value.ok !== undefined)) {
    const lines = [
      value.ok === true
        ? `Layout OK: ${value.nodes} nodes and ${value.edges} edges fit the ${value.canvas.width}x${value.canvas.height} canvas with at least ${ARCH_NODE_GAP} px between boxes.`
        : `${value.issues.length} layout issue(s) on a ${value.canvas.width}x${value.canvas.height} canvas:`
    ]
    for (const issue of value.issues ?? []) lines.push(`- ${issue.message}`)
    if (value.moved !== undefined) lines.push(`Moved: ${value.moved.length === 0 ? 'nothing' : value.moved.join(', ')}`)
    if (typeof value.archiveHint === 'string' && value.archiveHint !== '') lines.push(value.archiveHint)
    return [{ type: 'text', text: lines.join(NL) }]
  }
  if (args.op === 'get') {
    return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
  }
  if (Array.isArray(value.nodes)) {
    const text = `${value.id} v${value.version}: ${value.title} (${value.nodes.length} nodes, ${value.edges.length} edges, ${value.notes.length} notes)${typeof value.archiveHint === 'string' && value.archiveHint !== '' ? NL + value.archiveHint : ''}`
    return [{ type: 'text', text }]
  }
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

function renderWorklog(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  if (value !== null && typeof value === 'object' && value.item !== undefined) {
    const item = value.item
    const lines = [
      `${item.id} · ${item.status} · ${item.owner || 'unowned'} · ${item.title}`,
      `kind: ${item.kind}${item.parent === '' ? '' : ` · step of ${item.parent}`}`,
      `updated: ${item.updated || '—'}`,
      `next: ${item.next || '—'}`
    ]
    if (value.reopened !== undefined) {
      lines.push(
        '',
        `Returned ${value.reopened.id} to ${value.reopened.status}: a new open step means the review no longer covers it.`
      )
    }
    if (item.architectures?.length) lines.push(`Architecture cards: ${item.architectures.join(', ')}`)
    if (value.architectureOutcome) lines.push(`Architecture retirement: ${JSON.stringify(value.architectureOutcome)}`)
    if (item.blocked !== '') lines.push(`blocked: ${item.blocked}`)
    if (item.summary !== '') lines.push('', 'Summary:', item.summary)
    if (item.checklist.length > 0) {
      lines.push('', 'Checklist:')
      for (const entry of item.checklist) {
        lines.push(`- [${entry.done ? 'x' : ' '}] ${entry.text}${entry.note === '' ? '' : ` — ${entry.note}`}`)
      }
    }
    if (item.evidence.length > 0) {
      lines.push('', 'Evidence:')
      for (const entry of item.evidence) lines.push(`- ${entry}`)
    }
    if (item.deliverables.length > 0) {
      lines.push('', 'Deliverables:')
      for (const entry of item.deliverables) lines.push(`- ${entry.label || entry.path || entry.url}`)
    }
    if (item.history.length > 0) {
      lines.push('', 'History:')
      for (const entry of item.history.slice(-10)) lines.push(`- ${entry.at} ${entry.from} -> ${entry.to}${entry.by === '' ? '' : ` (${entry.by})`}`)
    }
    return [{ type: 'text', text: lines.join(NL) }]
  }
  if (value !== null && typeof value === 'object' && value.entry !== undefined) {
    const entry = value.entry
    return [{ type: 'text', text: `Recorded progress: ${entry.at} · ${entry.item || 'team'}${entry.by === '' ? '' : ` · ${entry.by}`} · ${entry.note}` }]
  }
  if (value !== null && typeof value === 'object' && Array.isArray(value.progress)) {
    return [{
      type: 'text',
      text: value.progress.length === 0
        ? 'No progress entries yet. Record one with research_worklog op=note.'
        : value.progress.join(NL)
    }]
  }
  const plan = value?.plan ?? {}
  const items = Array.isArray(value?.items) ? value.items : []
  const counts = value?.counts ?? {}
  const lines = [
    `Objective: ${plan.objective || 'TODO'}`,
    `Milestone: ${plan.milestone || 'TODO'}`,
    `Next: ${plan.next || 'TODO'}`,
    `Items: ${items.length} (${Object.entries(counts).map(([key, count]) => `${key} ${count}`).join(', ') || 'none'})`,
    ''
  ]
  for (const item of items) {
    const step = typeof item.parent === 'string' && item.parent !== '' ? ` (step of ${item.parent})` : ''
    lines.push(`- ${item.id} · ${item.status} · ${item.owner || 'unowned'} · ${item.title}${step}`)
    if (item.next) lines.push(`    next: ${item.next}`)
  }
  if (Array.isArray(value?.notes)) for (const note of value.notes) lines.push(`note: ${note}`)
  return [{ type: 'text', text: lines.join(NL) }]
}

function renderDecision(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  const entry = value?.decision
  if (entry !== undefined) return [{ type: 'text', text: `Recorded: ${entry.at} ${entry.decision}` }]
  const rows = Array.isArray(value?.decisions) ? value.decisions : []
  if (rows.length === 0) return [{ type: 'text', text: 'No decisions recorded.' }]
  return [{ type: 'text', text: rows.map((row) => `- ${String(row.at).slice(0, 10)} ${row.decision}${row.reason ? ` — ${row.reason}` : ''}`).join(NL) }]
}

function renderEvidence(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  const entry = value?.evidence
  if (entry !== undefined) return [{ type: 'text', text: `Recorded evidence: ${entry.claim}${entry.source ? ` (${entry.source})` : ''}` }]
  const rows = Array.isArray(value?.evidence) ? value.evidence : []
  if (rows.length === 0) return [{ type: 'text', text: 'No evidence recorded.' }]
  return [{ type: 'text', text: rows.map((row) => `- ${row.claim}${row.source ? ` — ${row.source}` : ''}${row.strength ? ` [${row.strength}]` : ''}`).join(NL) }]
}

function renderDesign(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  if (Array.isArray(value?.designs)) {
    if (value.designs.length === 0) return [{ type: 'text', text: 'No design records.' }]
    return [{ type: 'text', text: value.designs.map((d) => `- ${d.id} · ${d.status} · ${d.title} — ${d.question || 'no question yet'}`).join(NL) }]
  }
  const d = value ?? {}
  return [{
    type: 'text',
    text: [
      `Design ${d.id}: ${d.title}`,
      ...(d.architectures?.length ? [`Architecture cards: ${d.architectures.join(', ')}`] : []),
      ...(d.architectureOutcome ? [`Architecture retirement: ${JSON.stringify(d.architectureOutcome)}`] : []),
      `status: ${d.status}`,
      `question: ${d.question || 'TODO'}`,
      `hypotheses: ${(d.hypotheses ?? []).join(' | ') || '—'}`,
      `metrics: ${(d.metrics ?? []).join(', ') || '—'}`,
      `budget: ${d.budget || '—'}`,
      `doc: ${d.doc}`
    ].join(NL)
  }]
}

function renderMigrate(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  // op=scan
  if (value !== null && typeof value === 'object' && value.legacy !== undefined && value.state !== undefined) {
    const legacy = value.legacy
    const lines = [
      `schema: ${value.schemaVersion} -> ${value.migratesTo}${value.needsMigration ? ' (migration needed)' : ' (current)'}`,
      `legacy plan: ${legacy.plan ? 'yes' : 'no'}, index: ${legacy.index ? `${legacy.indexRows} row(s)` : 'no'}, cards: ${legacy.cards}, evidence view: ${legacy.evidenceView ? `${legacy.evidenceRows} row(s)` : 'no'}`,
      `state: items ${value.state.items}, evidence ${value.state.evidence}, plan ${value.state.plan ? 'yes' : 'no'}`
    ]
    if (value.strayTopLevel.length > 0) lines.push(`top-level directories kept in place: ${value.strayTopLevel.join(', ')}`)
    if (value.risks.length > 0) {
      lines.push('', 'Risks:')
      for (const risk of value.risks) lines.push(`- ${risk}`)
    }
    return [{ type: 'text', text: lines.join(NL) }]
  }
  // op=plan
  if (value !== null && typeof value === 'object' && value.changes !== undefined && value.items !== undefined) {
    const changes = value.changes
    const lines = [
      `dry run: ${changes.items} item(s), ${changes.evidence} evidence row(s), ${changes.bodies} card body/bodies, plan ${changes.planJson ? 'yes' : 'no'}, ${changes.skipped} skipped`,
      `legacy files (copied to .research/worklog/legacy/<timestamp>/, originals kept): ${value.legacyFiles.length}`
    ]
    if (value.items.length > 0) {
      lines.push('', 'Items:')
      for (const item of value.items.slice(0, 30)) {
        lines.push(`- ${item.id} · ${item.status} · ${item.title}${item.body === '' ? '' : ' (has body)'} — ${item.source}`)
      }
      if (value.items.length > 30) lines.push(`- … and ${value.items.length - 30} more`)
    }
    if (value.skipped.length > 0) {
      lines.push('', 'Skipped:')
      for (const entry of value.skipped) lines.push(`- ${entry.file}: ${entry.reason}`)
    }
    lines.push('', 'Nothing has been written. Apply with confirm: true after the user approves this dry run.')
    return [{ type: 'text', text: lines.join(NL) }]
  }
  // op=apply
  if (value !== null && typeof value === 'object' && value.report !== undefined) {
    const report = value.report
    const lines = [
      `migrated: ${report.imported.items} item(s), ${report.imported.evidence} evidence row(s), plan ${report.imported.plan ? 'imported' : 'not present'}`,
      `backup: ${report.backup}`,
      'originals were copied, never deleted; remove worklog/ and docs/evidence.md by hand once verify passes'
    ]
    for (const note of Array.isArray(value.notes) ? value.notes : []) lines.push(`- ${note}`)
    return [{ type: 'text', text: lines.join(NL) }]
  }
  if (value !== null && typeof value === 'object' && value.migrated === false) {
    return [{ type: 'text', text: (Array.isArray(value.notes) ? value.notes : ['nothing to migrate']).join(NL) }]
  }
  // op=verify
  if (value !== null && typeof value === 'object' && value.problems !== undefined) {
    const lines = [
      `${value.ok ? 'verify: PASS' : 'verify: FAIL'} · schema ${value.schemaVersion} · items ${value.items} (${value.migratedItems} imported, ${value.bodies} with body) · evidence ${value.evidence}`,
      `report expected: items ${value.expected.items}, evidence ${value.expected.evidence}${value.backup === '' ? '' : ` · backup ${value.backup}`}`
    ]
    for (const problem of value.problems) lines.push(`- ${problem}`)
    return [{ type: 'text', text: lines.join(NL) }]
  }
  // op=rollback
  if (value !== null && typeof value === 'object' && value.rolledBack !== undefined) {
    return [{ type: 'text', text: `rolled back from ${value.backup}: ${value.restored.join(', ') || 'nothing to restore'}` }]
  }
  return [{ type: 'text', text: JSON.stringify(value, null, 2) }]
}

export function renderState(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  const runs = Array.isArray(value?.runs) ? value.runs : []
  const open = runs.filter((run) => isOpenRunState(run?.state))
  const finished = runs.filter((run) => TERMINAL_RUN_STATES.has(run?.state))
  const total = Number.isInteger(value?.runsTotal) ? value.runsTotal : runs.length
  const finishedTotal = Number.isInteger(value?.finishedRunsTotal) ? value.finishedRunsTotal : finished.length
  const count = (state) => open.filter((run) => run?.state === state).length
  const lines = [renderWorklog(value.worklog)[0]?.text ?? '']
  if (value.pipeline) lines.push(pipelineText(value))
  const openSummary = open.length === 0
    ? '0 open'
    : `${open.length} open (${count('running')} running, ${count('approved')} approved not started, ${count('awaiting_approval')} awaiting approval, ${count('planned')} planned)`
  lines.push('', `Runs: ${total} total — ${openSummary}, ${finishedTotal} finished, designs: ${(value.designs ?? []).length}, architecture cards: ${(value.architectures ?? []).length}`)
  const progress = Array.isArray(value?.progress) ? value.progress : []
  if (progress.length > 0) {
    lines.push('', 'Progress (newest last):')
    for (const line of progress.slice(-10)) lines.push(line)
  }
  if (open.length > 0) {
    lines.push('', 'Open experiments (visible queue; running first, then approved not started, awaiting approval, planned):')
    for (const run of open) {
      const approval = typeof run.approval === 'string' && run.approval !== '' ? ` · approval ${run.approval}` : ''
      lines.push(`- ${run.name} · ${run.state}${approval}`)
    }
  }
  if (finished.length > 0) {
    lines.push('Finished experiments (newest first):')
    for (const run of finished.slice(0, 3)) {
      const detail = typeof run.evidence === 'string' && run.evidence !== ''
        ? run.evidence
        : typeof run.reason === 'string' ? run.reason : ''
      lines.push(`- ${run.name} · ${run.state}${detail !== '' ? ` · ${detail.slice(0, 160)}` : ''}`)
    }
  }
  return [{ type: 'text', text: lines.join(NL) }]
}

function rosterRow(ctx, id, name, role, items, routeRole = '') {
  const list = Array.isArray(items) ? items : []
  const open = list.find((item) => item.owner === name)
  let live
  if (typeof id === 'string' && id !== '') {
    try { live = ctx?.agents?.get?.(id) } catch { live = undefined }
  }
  // A session model change does not rewrite the Agent's initial options.
  let selected
  try { selected = live?.model?.current?.() } catch {}
  const route = typeof selected?.model === 'string' && selected.model.trim() ? selected : live?.options
  const liveModel = typeof route?.model === 'string' ? route.model : ''
  const liveEffortValue = route?.reasoningEffort ?? route?.effort
  const liveEffort = typeof liveEffortValue === 'string' ? liveEffortValue : ''
  const configured = role === 'teammate' ? modelForRole(routeRole !== '' ? routeRole : name) : undefined
  const model = liveModel !== ''
    ? liveModel
    : configured !== undefined ? `${configured.provider}/${configured.model}` : ''
  const effort = liveModel !== '' ? liveEffort : configured?.reasoningEffort ?? ''
  const source = liveModel !== '' ? 'live' : model !== '' ? 'configured' : 'unknown'
  return {
    id: typeof id === 'string' ? id : '',
    name,
    role,
    status: live?.status === 'running' ? 'running' : 'inactive',
    description: '',
    model,
    effort,
    modelSource: source,
    item: open === undefined ? null : { id: open.id, title: open.title, status: open.status, updated: open.updated, next: open.next }
  }
}

/**
 * Name the panel shows for a roster row. Resetting or re-creating a teammate
 * gives it a host-unique alias such as `runner-2`; that alias is only how the
 * child is addressed, not a second role. Plain role names and legacy or custom
 * names stay as recorded.
 */
function rosterDisplayName(record, name) {
  const raw = typeof name === 'string' ? name : ''
  const alias = /^([a-z]+)-([0-9]+)$/.exec(raw)
  if (alias === null || ROLE_NAMES.includes(alias[1]) === false) return raw
  const recorded = typeof record?.role === 'string' ? record.role : ''
  return recorded === '' || recorded === alias[1] ? alias[1] : raw
}



/** Read the teammates this preset recorded under a project. */
export function readTeamMembers(root) {
  if (typeof root !== 'string' || root === '') return new Map()
  const file = path.join(root, '.research', 'team', 'members.jsonl')
  let stat
  try {
    stat = fs.statSync(file)
  } catch {
    teamMembersCache.delete(root)
    return new Map()
  }
  const cached = teamMembersCache.get(root)
  if (cached !== undefined && cached.size === stat.size && cached.mtimeMs === stat.mtimeMs) return cached.members
  const members = new Map()
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/u)) {
      if (line.trim() === '') continue
      try {
        const row = JSON.parse(line)
        if (row === null || typeof row !== 'object' || typeof row.id !== 'string' || row.id === '') continue
        // A later row for the same id supersedes the earlier one. Archive and
        // restore both append a row, so this keeps the newest lifecycle state
        // without rewriting earlier ledger lines.
        members.set(row.id, {
          ...(typeof row.leadId === 'string' && row.leadId ? { leadId: row.leadId } : {}),
          name: typeof row.name === 'string' ? row.name : '',
          role: typeof row.role === 'string' ? row.role : '',
          ...(row.archived === true ? { archived: true } : {}),
          ...(typeof row.archivedAt === 'string' && row.archivedAt !== '' ? { archivedAt: row.archivedAt } : {}),
          ...(typeof row.reason === 'string' && row.reason !== '' ? { reason: row.reason } : {}),
          ...(typeof row.trigger === 'string' && row.trigger !== '' ? { trigger: row.trigger } : {})
        })
      } catch {}
    }
  } catch {}
  if (teamMembersCache.size >= MEMBERS_CACHE_LIMIT) {
    const oldest = teamMembersCache.keys().next().value
    if (oldest !== undefined) teamMembersCache.delete(oldest)
  }
  teamMembersCache.set(root, { size: stat.size, mtimeMs: stat.mtimeMs, members })
  return members
}

/** Shorten a session id for display when a child never got a name. */
export function shortSessionId(id) {
  if (typeof id !== 'string') return ''
  return id.length > 10 ? id.slice(0, 8) + '…' : id
}

/**
 * Recover the historical Team roster a session recorded before teammates became
 * subagents. This is exported and called from the modeled-teammates plugin,
 * whose fiber does not `inject` sessionQuery: a bare `ctx.sessionQuery` would
 * throw `cannot get property "sessionQuery" without inject` there, which took
 * the whole team roster down with it. `ctx.get` reads the service without that
 * requirement and answers undefined when the build has none.
 */
export async function legacyTeamMembers(ctx, sessionId) {
  const query = readSessionQuery(ctx)
  if (query === undefined || typeof query.observeSession !== 'function') return new Map()
  if (typeof sessionId !== 'string' || sessionId === '') return new Map()
  const cached = legacyTeamCache.get(sessionId)
  if (cached !== undefined) return cached
  const pending = readLegacyTeamMembers(query, sessionId)
  if (legacyTeamCache.size >= CACHE_LIMIT) {
    const oldest = legacyTeamCache.keys().next().value
    if (oldest !== undefined) legacyTeamCache.delete(oldest)
  }
  legacyTeamCache.set(sessionId, pending)
  try {
    return await pending
  } catch {
    // A failed observation must not pin an empty roster on this session.
    legacyTeamCache.delete(sessionId)
    return new Map()
  }
}

function readSessionQuery(ctx) {
  try {
    if (ctx === null || ctx === undefined) return undefined
    const service = typeof ctx.get === 'function'
      ? ctx.get('sessionQuery', false)
      : ctx.sessionQuery
    if (service === null || service === undefined) return undefined
    const kind = typeof service
    return kind === 'object' || kind === 'function' ? service : undefined
  } catch {
    return undefined
  }
}

async function readLegacyTeamMembers(query, sessionId) {
  const observation = await query.observeSession(sessionId)
  const members = new Map()
  try {
    for (const event of Array.isArray(observation?.events) ? observation.events : []) {
      if (event === null || typeof event !== 'object' || event.type !== TEAM_MEMBER_EVENT) continue
      const member = event.data?.member
      if (member === null || typeof member !== 'object') continue
      if (typeof member.id !== 'string' || member.id === '') continue
      if (typeof member.name !== 'string' || member.name === '') continue
      members.set(member.id, {
        name: member.name,
        description: typeof member.description === 'string' ? member.description : '',
        phase: typeof member.phase === 'string' ? member.phase : 'active'
      })
    }
  } finally {
    try {
      if (typeof observation?.[Symbol.dispose] === 'function') observation[Symbol.dispose]()
      else if (typeof observation?.dispose === 'function') observation.dispose()
    } catch {}
  }
  return members
}

/**
 * Read the live team from the subagent tree. Since DSH 0.2.2 a teammate is a
 * continuable child of the Lead, but only the children this preset recorded
 * (or the old session's team/member log) are members; arbitrary subagents,
 * including temporary ones, stay out.
 */
export async function teamRoster(ctx, sessionId, items, projectRoot) {
  try {
    const agent = typeof sessionId === 'string' && sessionId.length > 0 ? ctx?.agents?.get?.(sessionId) : undefined
    if (agent === undefined || agent === null) return []
    const service = ctx?.subagents
    if (service === undefined || typeof service.rootOf !== 'function' || typeof service.listDescendants !== 'function') return []
    const rootAgent = service.rootOf(agent)
    if (rootAgent === undefined || rootAgent === null || typeof rootAgent.id !== 'string') return []
    const signal = typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(4000)
      : undefined
    const entries = await service.listDescendants(rootAgent.id, signal)
    const legacy = await legacyTeamMembers(ctx, sessionId)
    // `projectRoot` is the project directory the route resolved. Keep it apart
    // from the root Agent: the previous shadowing read `members.jsonl` from
    // `[object Object]` and silently dropped every tracked teammate.
    const tracked = typeof projectRoot === 'string' && projectRoot !== '' ? readTeamMembers(projectRoot) : new Map()
    const hostArchive = Array.isArray(ctx.workspaceRegistry?.archivedSessionIds)
      ? ctx.workspaceRegistry.archivedSessionIds
      : undefined
    const lead = rosterRow(ctx, rootAgent.id, 'lead', 'lead', items)
    lead.description = 'root agent'
    const rows = [lead]
    const seen = new Set([lead.id])
    for (const entry of Array.isArray(entries) ? entries : []) {
      if (entry === null || typeof entry !== 'object') continue
      if (entry.kind === 'diagnostic' || entry.mode !== 'continuable') continue
      if (typeof entry.id !== 'string' || entry.id === '' || seen.has(entry.id)) continue
      seen.add(entry.id)
      const historical = legacy.get(entry.id)
      const path = typeof entry.path === 'string' && entry.path !== '' ? entry.path : ''
      const name = historical !== undefined ? historical.name : path !== '' ? path : shortSessionId(entry.id)
      // A teammate is a direct child of the Lead that this preset recorded.
      // A name is not membership evidence: a temporary subagent can be named
      // after a role word ("data-scout"), and children other plugins create
      // are not this team's members. Keep only recorded spawns and the
      // historical team/member entries below.
      const direct = path !== '' && path.includes('/') === false
      const retired = hostArchive === undefined
        ? tracked.get(entry.id)?.archived === true
        : hostArchive.includes(entry.id)
      const usable = retired === false && (historical !== undefined || (direct && tracked.has(entry.id)))
      if (usable === false) continue
      const record = tracked.get(entry.id)
      const routeRole = typeof record?.role === 'string' ? record.role : ''
      const row = rosterRow(ctx, entry.id, rosterDisplayName(record, name), 'teammate', items, routeRole)
      row.description = historical !== undefined && historical.description !== ''
        ? historical.description
        : typeof entry.label === 'string' ? entry.label : ''
      if (historical !== undefined) row.legacy = true
      rows.push(row)
    }
    for (const [id, member] of legacy) {
      if (seen.has(id)) continue
      seen.add(id)
      const row = rosterRow(ctx, id, member.name, 'teammate', items)
      row.status = member.phase === 'failed' ? 'failed' : member.phase === 'provisioning' ? 'provisioning' : row.status
      row.description = member.description
      row.legacy = true
      rows.push(row)
    }
    return rows
  } catch {
    return []
  }
}

/** Build one panel payload, including the live team for this session. */
export async function panelState(ctx, root, sessionId) {
  const state = buildPanelState(root, { sessionId })
  let lite = false
  try {
    const agent = typeof sessionId === 'string' && sessionId !== '' && typeof ctx?.agents?.get === 'function'
      ? ctx.agents.get(sessionId)
      : undefined
    lite = isLiteRoot(agent)
  } catch {
    lite = false
  }
  if (lite === true) {
    state.mode = 'lite'
    state.team = []
    if (typeof sessionId === 'string' && sessionId !== '') teamRosterFallback.delete(sessionId)
    return state
  }
  state.mode = 'team'
  const rows = await teamRoster(ctx, sessionId, state.cards, root)
  if (rows.length > 0) {
    if (typeof sessionId === 'string' && sessionId !== '') {
      teamRosterFallback.delete(sessionId)
      teamRosterFallback.set(sessionId, { rows, at: Date.now() })
      if (teamRosterFallback.size > CACHE_LIMIT) {
        const oldest = teamRosterFallback.keys().next().value
        if (oldest !== undefined) teamRosterFallback.delete(oldest)
      }
    }
    state.team = rows
    return state
  }
  const cached = typeof sessionId === 'string' && sessionId !== ''
    ? teamRosterFallback.get(sessionId)
    : undefined
  if (cached !== undefined && Date.now() - cached.at <= TEAM_ROSTER_FALLBACK_MS) {
    state.team = cached.rows
    return state
  }
  if (typeof sessionId === 'string' && sessionId !== '') teamRosterFallback.delete(sessionId)
  state.team = rows
  return state
}

function renderInit(value) {
  if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
    return [{ type: 'text', text: value.error }]
  }
  const lines = []
  lines.push(`Workspace: ${String(value?.cwd ?? '(unknown)')}`)
  lines.push(`Git: ${String(value?.gitState ?? '(unknown)')}${value?.repoRoot === undefined ? '' : ` (${String(value.repoRoot)})`}`)
  const created = Array.isArray(value?.created) ? value.created : []
  lines.push(created.length === 0 ? 'Created: nothing (already initialized)' : `Created: ${created.join(', ')}`)
  for (const note of Array.isArray(value?.notes) ? value.notes : []) lines.push(`- ${note}`)
  lines.push('Nothing was committed; commit the scaffold when the project rules ask for it.')
  return [{ type: 'text', text: lines.join(NL) }]
}

/** A temporary subagent context, as opposed to the session's main agent. */
function isSubagentExecution(agent) {
  const header = agent?.session?.header
  return header?.origin === 'subagent' || (typeof header?.delegationDepth === 'number' && header.delegationDepth > 0)
}

/**
 * Turn on Team collaboration for a root session. Teammates are continuable
 * subagent children, but the host exposes the team tools and guidance only
 * while the root session's Team selection is on, so a session started with
 * the toggle off cannot create or message teammates. The service is optional:
 * when the Agent Teams bundle is absent this is a no-op.
 */
export async function ensureTeamMode(ctx, agent) {
  if (agent === undefined || agent === null) return false
  // Only a research-team Lead gets Agent Teams and the Lead gate. A
  // Research Mode root, a creation-mode root and a session that switched away
  // from the team preset keep their own tools and stay out of host Team mode.
  if (isLeadRoot(agent) === false) {
    releaseLeadTools(agent)
    return false
  }
  restrictLeadTools(agent)
  const teams = typeof ctx.get === 'function' ? ctx.get('agentTeams', false) : undefined
  if (teams === undefined || teams === null) return false
  if (typeof teams.isEnabled !== 'function' || typeof teams.setEnabled !== 'function') return false
  try {
    if (teams.isEnabled(agent) === true) return true
    await teams.setEnabled(agent, true)
    return true
  } catch {
    return false
  }
}

export function apply(ctx, config = {}) {
  const liteMode = config?.mode === 'lite'
  // The session header keeps the preset a session was created with, so a
  // session switched to another preset would still read as a research Lead.
  // Ask the registry which preset generation the Agent is composed from (a
  // blank session can switch before its first turn and be recomposed without
  // changing the header), then the committed selection projection, and fall
  // back to the header only when the host has no registry.
  setLeadPresetReader((agent) => {
    const presets = typeof ctx.get === 'function' ? ctx.get('agentPresets', false) : undefined
    if (presets === undefined || presets === null) return undefined
    try {
      if (typeof presets.composedPreset === 'function') {
        const composed = presets.composedPreset(agent.ctx)
        if (typeof composed === 'string') return composed
      }
      if (typeof presets.presetForSession === 'function') return presets.presetForSession(agent.session) ?? null
    } catch {
      return undefined
    }
    return undefined
  })
  const disposeLeadGuard = liteMode ? () => {} : installLeadGate(ctx)
  const disposeSection = liteMode
    ? ctx.systemPrompt.section({
        name: 'plugin:dsh-research-team-worklog',
        order: 180,
        text: WORKLOG_PROTOCOL_LITE
      })
    : ctx.systemPrompt.section({
        name: 'plugin:dsh-research-team-worklog',
        order: 180,
        text: WORKLOG_PROTOCOL_EN
      })

  // The host shows the team tools only while the root session's Team selection
  // is on. Turn it on when a Research Team session starts, so creating a
  // teammate never depends on a manual toggle, and again before every spawn.
  const enableTeamFor = (agent, force = false) => {
    if (agent === undefined || agent === null) return
    if (agent.session?.header?.origin === 'subagent') return
    if (force !== true && isLeadRoot(agent) === false) return
    markLeadRoot(agent)
    restrictLeadTools(agent)
    void ensureTeamMode(ctx, agent)
  }

  const disposeTeamModeCreated = !liteMode && typeof ctx.on === 'function'
    ? ctx.on('agent/created', ({ agent } = {}) => {
        // Only an actual research-preset root gets Team collaboration and the
        // Lead gate; creation-mode sessions must keep their tools.
        if (isLeadRoot(agent)) enableTeamFor(agent)
      }, { global: true })
    : () => {}

  // A session can start under another preset and select this one a moment
  // later; the header keeps the creation-time preset, so the selection event is
  // the authority here. Mark on research-team and release on any other preset.
  // Retry briefly because the agent may not be registered yet when the event
  // fires.
  const disposeTeamModeSelected = !liteMode && typeof ctx.on === 'function'
    ? ctx.on('agent-preset/selected', (sessionId, agentPreset) => {
        if (typeof ctx.agents?.get !== 'function') return
        const attempt = (left) => {
          const agent = ctx.agents.get(sessionId)
          if (agent !== undefined) {
            if (agentPreset === RESEARCH_PRESET_ID) enableTeamFor(agent, true)
            else unmarkLeadRoot(agent)
            return
          }
          if (left > 0) setTimeout(() => attempt(left - 1), 50)
        }
        attempt(20)
      }, { global: true })
    : () => {}

  const disposeTeamMode = () => {
    disposeTeamModeCreated()
    disposeTeamModeSelected()
  }

  const disposeTool = ctx.tools.register({
    name: 'research_project',
    description:
      'Resolve the current DSH project (workspace) for the calling session. ' +
      'Returns workspaceId, title and path. Call it first: every research tool resolves the same project root, so the worklog, runs and cards land in one project.',
    parameters: {
      type: 'object',
      properties: {},
      additionalProperties: false
    },
    output: {
      schema: {},
      render(_args, value) {
        if (value !== null && typeof value === 'object' && typeof value.error === 'string') {
          return [{ type: 'text', text: value.error }]
        }
        const title = typeof value?.title === 'string' ? value.title : '(untitled)'
        const id = typeof value?.id === 'string' ? value.id : '(unknown)'
        const path = typeof value?.path === 'string' ? value.path : '(unknown)'
        return [{
          type: 'text',
          text: `Current project: ${title}${NL}workspaceId: ${id}${NL}Path: ${path}`
        }]
      }
    },
    async execute(_args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) {
        return { error: 'Cannot determine the session working directory; workspaceId was not resolved. Ask the user to confirm the project.' }
      }
      const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
      if (workspace === undefined) {
        return {
          error:
            `The current directory is not registered as a DSH project: ${cwd}. ` +
            'Open it as a project in the DSH GUI, or ask the user to confirm the workspaceId; do not guess.'
        }
      }
      return { id: workspace.id, title: workspace.title, path: workspaceDirectory(ctx, workspace) ?? cwd }
    }
  })

  const disposeInit = ctx.tools.register({
    name: 'research_workspace_init',
    description:
      'Bootstrap durable work tracking in the session workspace when the agent judges that substantive work is starting: seed .research/worklog/plan.json, and initialize a git repository when the workspace is not already inside one. A legacy worklog/ found at the root is reported but never imported here; research_migrate handles that with a dry run, a backup and a rollback. Writes at the registered project root so every session on the project shares one worklog; the session directory is used when the directory is not a registered project. Idempotent, never nested, never commits. Simple questions and one-off reads do not need it.',
    parameters: {
      type: 'object',
      properties: {
        objective: {
          type: 'string',
          description: 'Optional one-line objective seeded into the worklog plan.json.'
        }
      },
      additionalProperties: false
    },
    output: {
      schema: {},
      render(_args, value) {
        return renderInit(value)
      }
    },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) {
        return { error: 'Cannot determine the session working directory; the workspace was not initialized.' }
      }
      // One worklog per project: resolve the registered project root so a
      // session opened in a subdirectory does not create a second worklog.
      let target = cwd
      try {
        const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
        const directory = workspaceDirectory(ctx, workspace)
        if (directory !== undefined) target = directory
      } catch {
        target = cwd
      }
      try {
        return await initWorkspace(target, typeof args.objective === 'string' ? args.objective : '')
      } catch (error) {
        return { error: `Workspace init failed: ${oneLine(error instanceof Error ? error.message : error)}` }
      }
    }
  })

  const disposeScope = ctx.tools.register({
    name: 'research_scope_check',
    description: liteMode
      ? 'Check changed files against explicit allowed project-relative path prefixes. Pass `allow` with the allowed prefixes for this task, then `paths`, or a base commit with an optional head to read `git diff --name-only base..head`. Returns PASS or FAIL with every file outside the allowed prefixes; narrow an over-broad task, get approval for wider scope, or revert the out-of-scope change. Tool-written state under .research/worklog/, .research/decisions.jsonl, .research/evidence.jsonl and the migration report is ignored. A `naming` list adds docs/ warnings without failing the check: a report folder is 001-<slug> (three digits, append-only), a design file is named after its design id, paper files are main.tex or NN-<slug>.tex, a shared figure is fig-<slug>.<ext>, and every segment is a lowercase ASCII slug.'
      : 'Check the files a teammate changed against that role\'s write envelope before a work item handoff. Pass paths, or a base commit (with an optional head) to read `git diff --name-only base..head`. Returns PASS or FAIL with every file outside the envelope; a violation is fixed by moving the change to its owning role. Tool-written state under .research/worklog/, .research/decisions.jsonl, .research/evidence.jsonl and the migration report is ignored, so ledger bookkeeping does not fail a handoff. The envelope table is the default; a role-owned path under .research/ (docs/, designs/, literature.json, architecture/) is checked normally. A `naming` list adds docs/ warnings without failing the check: a report folder is 001-<slug> (three digits, append-only), a design file is named after its design id, paper files are main.tex or NN-<slug>.tex, a shared figure is fig-<slug>.<ext>, and every segment is a lowercase ASCII slug.',
    parameters: liteMode
      ? {
          type: 'object',
          properties: {
            allow: {
              type: 'array',
              items: { type: 'string' },
              description: 'Allowed project-relative path prefixes for this task, for example "src/" and "tests/". A path is allowed when it equals a prefix or starts with prefix + "/".'
            },
            paths: {
              type: 'array',
              items: { type: 'string' },
              description: 'Repository-relative changed files. Omit to use base/head with git diff.'
            },
            base: {
              type: 'string',
              description: 'Base commit or ref for `git diff --name-only base..head`.'
            },
            head: {
              type: 'string',
              description: 'Head commit for the diff; defaults to HEAD.'
            }
          },
          required: ['allow'],
          additionalProperties: false
        }
      : {
          type: 'object',
          properties: {
            role: {
              type: 'string',
              description: 'Role whose envelope to check: advisor, researcher, data, designer, builder, runner, reviewer, writer, or lead.'
            },
            paths: {
              type: 'array',
              items: { type: 'string' },
              description: 'Repository-relative changed files. Omit to use base/head with git diff.'
            },
            base: {
              type: 'string',
              description: 'Base commit or ref for `git diff --name-only base..head`.'
            },
            head: {
              type: 'string',
              description: 'Head commit for the diff; defaults to HEAD.'
            }
          },
          required: ['role'],
          additionalProperties: false
        },
    output: {
      schema: {},
      render(_args, value) {
        return renderScope(value)
      }
    },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const role = typeof args.role === 'string' ? args.role : ''
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) {
        return { error: 'Cannot determine the session working directory; no files were checked.' }
      }
      let files
      if (Array.isArray(args.paths)) {
        files = args.paths
      } else if (typeof args.base === 'string' && args.base.length > 0) {
        const head = typeof args.head === 'string' && args.head.length > 0 ? args.head : 'HEAD'
        try {
          const result = await runGit(cwd, ['diff', '--name-only', `${args.base}..${head}`])
          files = String(result.stdout ?? '')
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => line.length > 0)
        } catch (error) {
          return { error: `Cannot read the git diff: ${oneLine(error instanceof Error ? error.message : error)}` }
        }
      } else {
        return { error: 'Pass paths, or base (with an optional head) to read a git diff.' }
      }
      const scope = liteMode ? checkAllowedScope(args.allow, files) : checkScope(role, files)
      if (scope.error !== undefined) return { cwd, ...scope }
      const designIds = []
      try {
        const dir = path.join(cwd, '.research', 'designs')
        for (const name of fs.readdirSync(dir)) {
          if (name.endsWith('.json')) designIds.push(name.slice(0, -5))
        }
      } catch {}
      return { cwd, ...scope, naming: docsNamingIssues(files, designIds) }
    }
  })

  const panelRoute = '/api/dsh-research-team-panel'
  const panelHandler = async (req, res) => {
    try {
      if (!trustedRequest(req)) {
        jsonResponse(res, 403, { ok: false, code: 'panel.untrusted', error: 'panel requests must come from the local GUI' })
        return
      }
      const url = new URL(req.url ?? '/', 'http://localhost')
      const sessionId = req.method === 'GET' ? url.searchParams.get('session') : undefined
      if (typeof sessionId === 'string' && typeof ctx.agents?.get === 'function') {
        const sessionAgent = ctx.agents.get(sessionId)
        if (sessionAgent !== undefined) void ensureTeamMode(ctx, sessionAgent)
      }
      if (req.method === 'GET') {
        const root = await sessionProjectRoot(ctx, sessionId)
        if (root === undefined) {
          jsonResponse(res, 404, { ok: false, code: 'panel.no-project', error: 'cannot resolve the project for this session' })
          return
        }
        const state = await panelState(ctx, root, sessionId)
        jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (req.method !== 'POST') {
        jsonResponse(res, 405, { ok: false, code: 'panel.method', error: 'method not allowed' })
        return
      }
      const body = await readBody(req)
      const root = await sessionProjectRoot(ctx, typeof body?.sessionId === 'string' ? body.sessionId : undefined)
      if (root === undefined) {
        jsonResponse(res, 404, { ok: false, code: 'panel.no-project', error: 'cannot resolve the project for this session' })
        return
      }
      if (body?.op === 'approval-mode') {
        const mode = body.mode === 'auto' ? 'auto' : body.mode === 'required' ? 'required' : ''
        if (mode === '') {
          jsonResponse(res, 400, { ok: false, code: 'panel.approval-mode', error: 'mode must be required or auto' })
          return
        }
        writeExperimentSettings(root, { approval: mode })
        const state = await panelState(ctx, root, body?.sessionId); jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (body?.op === 'architecture-auto') {
        const result = setAutoArchive(root,body.enabled)
        if (result.error) { jsonResponse(res,400,{ok:false,...result}); return }
        jsonResponse(res,200,{ok:true,...await panelState(ctx,root,body.sessionId)})
        return
      }
      if (body?.op === 'decision-mode') {
        const mode = body.mode === 'advisor' ? 'advisor' : body.mode === 'human' ? 'human' : ''
        if (mode === '') {
          jsonResponse(res, 400, { ok: false, code: 'panel.decision-mode', error: 'mode must be human or advisor' })
          return
        }
        let liteSession = false
        try {
          liteSession = isLiteRoot(ctx.agents?.get?.(body?.sessionId))
        } catch {
          liteSession = false
        }
        if (liteSession && mode !== 'human') {
          jsonResponse(res, 400, { ok: false, code: 'panel.decision-mode', error: 'Research Mode keeps decision mode human; advisor mode is not available in this preset' })
          return
        }
        writeWorklogSettings(root, { blockedMode: mode })
        const state = await panelState(ctx, root, body?.sessionId); jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (body?.op === 'approve') {
        const decision = body.decision === 'approved' || body.decision === 'rejected' ? body.decision : ''
        if (decision === '') {
          jsonResponse(res, 400, { ok: false, code: 'panel.decision', error: 'decision must be approved or rejected' })
          return
        }
        const result = setRunApproval(root, body.runId, decision)
        if (result.error !== undefined) {
          jsonResponse(res, 409, { ok: false, error: result.error })
          return
        }
        const state = await panelState(ctx, root, body?.sessionId); jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (body?.op === 'cancel') {
        const result = cancelRun(root, { run: body.runId, reason: body.reason, by: 'user' })
        if (result.error !== undefined) {
          jsonResponse(res, 409, { ok: false, error: result.error })
          return
        }
        const state = await panelState(ctx, root, body?.sessionId); jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (body?.op === 'open-file') {
        const result = openProjectFile(root, body.path)
        jsonResponse(res, result.ok ? 200 : 400, result)
        return
      }
      if (body?.op === 'open-zotero') {
        if (isZoteroItemKey(body.id) === false) {
          jsonResponse(res, 400, { ok: false, code: 'panel.zotero-key', error: 'id must be the 8-character Zotero item key' })
          return
        }
        const opened = openZoteroItem(body.id)
        jsonResponse(res, opened.ok ? 200 : 500, { ok: opened.ok, url: opened.url, error: opened.error })
        return
      }
      if (body?.op === 'arrange') {
        const target = readArchitectureCard(root, body.id)
        if (target === undefined) {
          jsonResponse(res, 404, { ok: false, code: 'panel.no-card', error: `No architecture card "${String(body.id)}".` })
          return
        }
        const arranged = arrangeArchitectureCard(target)
        const saved = saveArchitectureCard(root, { ...target, canvas: arranged.canvas, nodes: arranged.nodes }, target.version)
        if (saved.error !== undefined) {
          jsonResponse(res, 400, { ok: false, error: saved.error })
          return
        }
        const state = await panelState(ctx, root, body?.sessionId)
        jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (body?.op === 'fold') {
        const stored = writePanelUi({ folded: body.folded, literatureOpen: body.literatureOpen })
        const state = await panelState(ctx, root, body?.sessionId)
        jsonResponse(res, 200, { ok: true, folded: stored.folded, literatureOpen: stored.literatureOpen, ...state })
        return
      }
      if (body?.op === 'archive') {
        const result = setArchitectureArchived(root, body.id, body.archived === true)
        if (result.error !== undefined) {
          jsonResponse(res, 404, { ok: false, error: result.error })
          return
        }
        const state = await panelState(ctx, root, body?.sessionId); jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      const card = readArchitectureCard(root, body?.id)
      if (body?.op === 'item') {
        const decision = decideItem(root, { id: body.itemId, decision: body.decision, reason: body.reason })
        if (decision.error !== undefined) { jsonResponse(res, 400, { error: decision.error }); return }
        const state = await panelState(ctx, root, body?.sessionId); jsonResponse(res, 200, { ok: true, ...state })
        return
      }
      if (body?.op === 'annotate') {
        if (card === undefined) {
          jsonResponse(res, 404, { ok: false, code: 'panel.no-card', error: 'card not found' })
          return
        }
        const text = shortText(body.text, 800)
        if (text === '') {
          jsonResponse(res, 400, { ok: false, code: 'panel.empty-note', error: 'note text is empty' })
          return
        }
        const targets = Array.isArray(body.targets) ? body.targets : []
        const next = saveArchitectureCard(root, { ...card, notes: [...(card.notes ?? []), { text, targets }] }, card.version)
        if (next.error !== undefined) {
          jsonResponse(res, 409, { ok: false, error: next.error })
          return
        }
        jsonResponse(res, 200, { ok: true, card: next })
        return
      }
      if (body?.op === 'patch') {
        if (card === undefined) {
          jsonResponse(res, 404, { ok: false, code: 'panel.no-card', error: 'card not found' })
          return
        }
        const moves = new Map((Array.isArray(body.moves) ? body.moves : []).map((move) => [String(move?.id), move]))
        const nodes = (card.nodes ?? []).map((node) => {
          const move = moves.get(node.id)
          if (move === undefined) return node
          return { ...node, x: clampNumber(move.x, 0, 4000, node.x), y: clampNumber(move.y, 0, 4000, node.y) }
        })
        const next = saveArchitectureCard(root, { ...card, nodes }, body.version)
        if (next.error !== undefined) {
          jsonResponse(res, 409, { ok: false, error: next.error })
          return
        }
        jsonResponse(res, 200, { ok: true, card: next })
        return
      }
      jsonResponse(res, 400, { ok: false, code: 'panel.unknown-op', error: 'unknown operation' })
    } catch (error) {
      jsonResponse(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  }
  let disposePanel = () => {}
  try {
    disposePanel = ctx.webServer.register({ kind: 'exact', path: panelRoute, handler: panelHandler })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (!message.includes(`webserver: duplicate exact route "${panelRoute}"`)) throw error
  }

  const disposeArchitecture = ctx.tools.register({
    name: 'research_architecture',
    description:
      'Read or update the architecture cards shown in the Research sidebar: the diagrams of this project, stored as JSON under .research/architecture/<id>.json. Show only the model-design computational structure/overview — not implementation module lists, file layout or data-flow details. A project names its own groups, one group per aspect it wants to show (for example model, training or data), and the panel draws one chip row per group; put every card in the group it belongs to. Use op=list to see them, op=get to read one, op=save to create or update, op=check to audit the layout, op=arrange to re-lay it out automatically, op=remove to delete, op=archive to retire one and op=restore to bring it back. A card is a node/edge graph with absolute coordinates, a specific short title shown on its chip and a description shown in the chip hover card, and it already sits in its group row, so do not repeat the group name as a prefix (write Analysis path, not Model: Analysis path); before updating an existing card, read it and pass expectedVersion so a concurrent edit is not overwritten. Tag each node with its role when it is clear: `input` for an external source, `data` for a dataset or preprocessing step, `module` for an ordinary step (the default), `output` for a result, `loss` for an objective, and `note` for an annotation; the kind selects the accent and badge, so leaving every node at module makes the diagram uniform. op=archive retires a card without deleting it, and an archived card is hidden from the panel until op=restore brings it back. Keep 3 to 16 nodes per card and at most 5 active unarchived cards; when more than 3 are active, the tool reminds the team to archive obsolete or superseded cards. The user can select nodes in the sidebar and quote them into the conversation composer; when the point should stay with the card, record it in `notes` with op=save, and read the card before answering it. ' + (liteMode ? 'You own every architecture card in this mode: keep each model design overview card current in its project group with accurate coordinates, descriptions and notes, and have a fresh-context temporary subagent read the relevant cards before a results review.' : 'The designer owns the model design overview card and the builder keeps it faithful to the implementation (implementation wins if they differ); the advisor reads it before a review, and the reviewer checks it at the results gate.') + ' You cannot see the rendered picture, so after op=save call op=check: it reports boxes that overlap, sit closer than 24 px, run past the canvas, or edges that cross, in plain coordinates. Fix the coordinates yourself or call op=arrange: it sizes every box from its label exactly the way the panel draws it (CJK counts one em, Latin 0.55 em, width capped at 220), orders each level to reduce crossed edges, lays the card out left-to-right and falls back to top-to-bottom only when that is clearly more legible in the narrow sidebar, grows the canvas and saves the result; then op=check again until it is clean. Node w and h in the card are ignored, because the panel measures the box from the label. Both a card and a node may carry a `description` of up to 120 characters. The card description is the short summary in the chip hover card; the node description shows up to three lines on the box and the full text in its hover card. Keep them summaries: move longer detail into `notes` instead of stretching the hover card.',
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['list', 'get', 'save', 'check', 'arrange', 'remove', 'archive', 'restore'] },
        id: { type: 'string', description: 'Card id matching [a-z0-9][a-z0-9_-]{0,63}.' },
        card: {
          type: 'object',
          description: 'Full card for op=save: id, title (a specific short title, under 40 characters, shown on the sidebar chip; the chip already sits in its group row, so do not prefix it with the group name), description (a short summary shown in the chip hover card, up to 120 characters), group (the aspect this card belongs to, up to 24 characters, for example model, training or data; a project defines its own), kind (an optional color hint: method, model, experiment, pipeline), canvas {width,height}, nodes, edges, and notes. The panel is a narrow column: show only the model-design computational structure/overview, keep 3 to 16 nodes and short labels (a label wraps to at most two lines), and call op=arrange to place them instead of hand-writing coordinates. Node w and h are ignored because the box is measured from the label. Set each node kind when its role is clear: input for a source, data for a dataset or preprocessing step, module for an ordinary step (the default), output for a result, loss for an objective, note for an annotation. The kind drives the node accent and badge.',
          properties: {
            id: { type: 'string', description: 'Card id matching [a-z0-9][a-z0-9_-]{0,63}.' },
            title: { type: 'string', description: 'Short title shown on the sidebar chip; do not prefix it with the group name.' },
            description: { type: 'string', description: 'Short hover summary, up to 120 characters. Put longer detail in notes.' },
            group: { type: 'string', description: 'Card group, up to 24 characters; the project defines its own groups.' },
            kind: { type: 'string', enum: CARD_KINDS, description: 'Optional card category color hint.' },
            canvas: { type: 'object', properties: { width: { type: 'number' }, height: { type: 'number' } } },
            nodes: {
              type: 'array',
              description: 'Diagram nodes. Keep 3 to 16. Label wraps to at most two lines.',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  label: { type: 'string' },
                  kind: {
                    type: 'string',
                    enum: NODE_KINDS,
                    description: 'Node role. input = external source; data = dataset or preprocessing; module = ordinary step (default); output = result; loss = objective; note = annotation. Selects the accent and badge.'
                  },
                  description: { type: 'string', description: 'Optional hover summary, up to 120 characters; the box shows three lines.' },
                  x: { type: 'number' },
                  y: { type: 'number' },
                  w: { type: 'number' },
                  h: { type: 'number' }
                }
              }
            },
            edges: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  from: { type: 'string' },
                  to: { type: 'string' },
                  label: { type: 'string' }
                }
              }
            },
            notes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  text: { type: 'string' },
                  targets: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        },
        expectedVersion: { type: 'number', description: 'For op=save on an existing card, the version you read; a mismatch is rejected.' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: {
      schema: {},
      render(args, value) {
        return renderArchitecture(value, args)
      }
    },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) {
        return { error: 'Cannot determine the session working directory; no card was read or written.' }
      }
      const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
      const root = workspaceDirectory(ctx, workspace) ?? cwd
      const op = typeof args.op === 'string' ? args.op : ''
      const hintAfter = () => architectureArchiveHint(activeArchitectureCount(root))
      if (op === 'list') return listArchitectureCards(root)
      if (op === 'get') {
        const card = readArchitectureCard(root, args.id)
        return card === undefined ? { error: `No architecture card "${String(args.id)}".` } : card
      }
      if (op === 'remove') {
        const id = sanitizeCardId(args.id)
        if (id === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
        const file = path.join(architectureDir(root), `${id}.json`)
        if (!fs.existsSync(file)) return { error: `No architecture card "${id}".` }
        const error = removalError(root,id)
        if (error) return {error}
        fs.unlinkSync(file)
        return { id, removed: true }
      }
      if (op === 'save') {
        const saved = saveArchitectureCard(root, args.card, args.expectedVersion)
        if (saved.error !== undefined) return saved
        const hint = hintAfter()
        return hint === '' ? saved : { ...saved, archiveHint: hint }
      }
      if (op === 'check') {
        const card = readArchitectureCard(root, args.id)
        if (card === undefined) return { error: `No architecture card "${String(args.id)}".` }
        const audit = checkArchitectureCard(card)
        const hint = hintAfter()
        return hint === '' ? audit : { ...audit, archiveHint: hint }
      }
      if (op === 'arrange') {
        const card = readArchitectureCard(root, args.id)
        if (card === undefined) return { error: `No architecture card "${String(args.id)}".` }
        const arranged = arrangeArchitectureCard(card)
        const saved = saveArchitectureCard(root, { ...card, canvas: arranged.canvas, nodes: arranged.nodes }, card.version)
        if (saved.error !== undefined) return saved
        const audit = checkArchitectureCard(saved)
        const result = {
          ok: audit.ok,
          id: saved.id,
          version: saved.version,
          canvas: saved.canvas,
          moved: arranged.moved,
          nodes: audit.nodes,
          edges: audit.edges,
          issues: audit.issues
        }
        const hint = hintAfter()
        return hint === '' ? result : { ...result, archiveHint: hint }
      }
      if (op === 'archive' || op === 'restore') {
        const changed = setArchitectureArchived(root, args.id, op === 'archive')
        if (changed.error !== undefined) return changed
        const hint = hintAfter()
        return hint === '' ? changed : { ...changed, archiveHint: hint }
      }
      return { error: `Unknown op "${op}"; expected list, get, save, check, arrange, remove, archive or restore.` }
    }
  })

  const disposeExperiment = ctx.tools.register({
    name: 'research_experiment',
    description:
      'Manage experiment manifests without hand edits. policy reads user constraints; ' + (liteMode ? 'the main agent records them with the current revision.' : 'Lead patches them with the current revision.') + ' register records the decision rule, seeds, budget and exclusive resource; only panel approval or auto mode admits a run. Use prepare for readiness and ETA. list shows every unfinished run first (running, approved not started, awaiting approval, planned), then all finished runs, newest first; get reads one run. cancel (also accepts withdraw or revoke) withdraws an unstarted run — planned, awaiting approval or approved not started — into the terminal canceled state with an optional reason, so it leaves the launch queue and can no longer start; reject records a rejected approval decision. A running or already finished run cannot be canceled: record its actual outcome with finish instead. Check pipeline.resources for ready successors. ' + (liteMode ? 'Call check_start before launching and check_stop before deliberately terminating a process.' : 'Runner must check_start before launching and check_stop before terminating a process.') + ' Checks do not launch, reserve or kill. start records a real launch; finish records completed, stopped or failed with reason and evidence. Pass actual startedAt and finishedAt to reconcile external runs. Never use ETA as a timeout.',
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['list', 'get', 'register', 'prepare', 'policy', 'check_start', 'check_stop', 'start', 'finish', 'cancel', 'withdraw', 'revoke', 'reject'], description: 'policy reads or patches user requirements ' + (liteMode ? '(main agent only). ' : '(Lead only). ') + 'prepare records readiness. Check before launch or termination; checks do not control processes. finish records actual outcomes. cancel/withdraw/revoke withdraw an unstarted run as canceled; reject records a rejected approval decision.' },
        ...pipelineParams,
        architectures: { type: 'array', items: { type: 'string' }, uniqueItems: true, description: 'register/prepare: pin the current versions of these active architecture card IDs. Omit to preserve existing pins. Changed pins require a fresh reviewReady confirmation before launch. Use [] to clear pins before launch.' },
        run: { type: 'string', description: 'Run id, [A-Za-z0-9._-] characters.' },
        question: { type: 'string', description: 'register: the question this run settles.' },
        hypothesis: { type: 'string', description: 'register: the hypothesis under test.' },
        decisionRule: { type: 'string', description: 'register: the pre-registered expected outcome, kill criterion and effect size.' },
        seeds: { type: 'string', description: 'register: planned seeds, e.g. 4.' },
        budget: { type: 'string', description: 'register: compute budget, e.g. 6 GPU-hours.' },
        startedAt: { type: 'string', description: 'start/finish: ISO 8601 time the run actually started, when this tool did not see the launch; defaults to now.' },
        finishedAt: { type: 'string', description: 'finish: ISO 8601 time the run actually ended; defaults to now, and it must not precede startedAt.' },
        state: { type: 'string', enum: ['completed', 'stopped', 'failed'], description: 'finish: terminal state.' },
        reason: { type: 'string', description: 'finish/cancel: why it ended, especially for stopped, failed or canceled before launch.' },
        evidence: { type: 'string', description: 'finish: where the numbers are (log, table, summary path).' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: {
      schema: {},
      render(_args, value) {
        return [{ type: 'text', text: renderExperiment(value) }]
      }
    },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) return { error: 'cannot resolve the project directory' }
      const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
      const root = workspaceDirectory(ctx, workspace) ?? cwd
      const op = typeof args.op === 'string' ? args.op : ''
      if (op === 'list') {
        const panel = buildPanelState(root)
        return {
          policy:panel.policy, pipeline:panel.pipeline, runtimeInfo:panel.runtimeInfo,
          runs: panel.runs,
          runsTotal: panel.runsTotal,
          openRunsTotal: panel.openRunsTotal,
          finishedRunsTotal: panel.finishedRunsTotal,
          finishedRunsShown: panel.finishedRunsShown
        }
      }
      if (op === 'get') {
        const id = String(args.run ?? '')
        const manifest = readRunManifest(root, id)
        return manifest === undefined ? { error: `run "${id}" has no manifest` } : manifest
      }
      if (op === 'register') return registerRun(root, args)
      if (op === 'policy') {
        const agent = exec?.agent
        const allowed = liteMode
          ? isLiteRoot(agent)
          : isLeadRoot(agent) && !(agent?.session?.header?.delegationDepth > 0)
        return policyRequest(
          root,
          args,
          allowed,
          liteMode ? 'Only the main agent of this Research Mode session can record user requirements.' : undefined
        )
      }
      if (op === 'prepare') return prepareRun(root,args)
      if (op === 'check_start') return startRun(root,args,true)
      if (op === 'check_stop') return checkStop(root,args)
      if (op === 'start') return startRun(root, args)
      if (op === 'finish') return finishRun(root, args)
      if (op === 'cancel' || op === 'withdraw' || op === 'revoke') {
        if (liteMode && isSubagentExecution(exec?.agent)) {
          return { error: 'Temporary subagents do not withdraw runs; report the finding to the main agent.' }
        }
        if (liteMode) return cancelRun(root, { ...args, by: 'self' })
        const member = isSubagentExecution(exec?.agent)
        return cancelRun(root, { ...args, by: member ? 'member' : 'lead' })
      }
      if (op === 'reject') {
        if (liteMode && isSubagentExecution(exec?.agent)) {
          return { error: 'Temporary subagents do not change panel approval state; report the finding to the main agent.' }
        }
        return setRunApproval(root, args.run, 'rejected')
      }
      return { error: `Unknown experiment op "${op}".` }
    }
  })


  const disposeWorklog = ctx.tools.register({
    name: 'research_worklog',
    description:
      'Read and write the project worklog. The machine state lives in .research/worklog (plan.json, one items/<id>.json per item, and PROGRESS.md, an append-only English progress log); this is the only copy, there is no generated markdown mirror, so edit nothing by hand. ops: init (create the store; a legacy worklog/ at the root is reported, and research_migrate imports it), list, get (one item with its history), note (append one progress line: pass note, plus optional id and by; never rewrite earlier lines), progress (read the newest lines, default 20), update (create or patch an item: title, owner, status, kind, next, blocked, summary, base, head, evidence, checklist, deliverables: an array of { label, path } files relative to the project root, or { label, url } for an http(s) link; the panel shows each as a button that opens it in the right sidebar; architectures: an array of architecture-card ids listed as linked cards on the expanded item, and clicking one opens that card), claim (take an item as owner and set in_progress; ' + (liteMode ? 'claim it as owner=self: the main agent is the sole owner, and temporary subagents do not own or claim items;' : 'only the owner named on the item may claim it, and the Lead can claim only owner=lead items;') + ' claiming a step also starts its still-todo parent; adding an open step to an item in in_review returns that item to in_progress), gate (set in_review after writing the checklist with evidence, summary, base..head and next), plan (patch objective, milestone, milestones, next; objective is the one-line title at the top of the Research panel). Status is one of todo, in_progress, in_review, blocked, done, canceled; an item enters in_progress only through claim, never through update. An internal step may be closed with done by its owner, while a gated item reaches done only after the user accepted it in the Research panel. Moves follow one table: todo -> in_progress -> in_review -> done, with blocked and canceled as side states; blocked requires its reason, canceled may carry one (usually an internal step), a gate requires at least one evidence entry or a noted checklist item, and every move is kept in the item history. A done or canceled item refuses new open steps, so a review always covers its steps. Every kind=internal item must pass parent with the id of an existing kind=gated top-level item; a gated item cannot take a parent, and the hierarchy is at most one level. An existing internal item with no valid gated parent is refused until updated with one or converted to gated; the panel shows that step inside the item. ' + (liteMode ? 'Decision mode is fixed to human: a blocked item says what it waits for, the main agent decides ordinary research choices, and only user-owned decisions go to the user.' : 'Project decision mode (op=decision-mode): human routes unresolved decisions to the user. Advisor: ' + ADVISOR_GUIDANCE),
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['init', 'list', 'get', 'note', 'progress', 'update', 'claim', 'gate', 'plan', 'decision-mode'] },
        id: { type: 'string', description: 'Work item id, [A-Za-z0-9][A-Za-z0-9._-]{0,63}.' },
        note: { type: 'string', description: 'op=note: one English line of internal progress, at most 600 characters.' },
        limit: { type: 'number', description: 'op=progress: how many trailing lines to return; default 20.' },
        title: { type: 'string' },
        owner: { type: 'string', description: liteMode ? 'Use "self": the main agent is the sole owner in Research Mode.' : 'Role name of the owner, one of the eight standard teammate roles (advisor, researcher, data, designer, builder, runner, reviewer, writer).' },
        status: { type: 'string', enum: ['todo', 'in_progress', 'in_review', 'blocked', 'done', 'canceled'] },
        kind: { type: 'string', enum: ['gated', 'internal'] },
        parent: { type: 'string', description: 'Required when kind=internal: the id of the existing gated top-level item this step serves; a gated item cannot have a parent. The panel nests the step inside that item when expanded.' },
        next: { type: 'string' },
        blocked: { type: 'string' },
        blockedMode: liteMode
          ? {
              type: 'string',
              enum: ['human'],
              description: 'Fixed to human in Research Mode: blocked items carry a reason and the main agent decides research choices or asks the user when their authority is required.'
            }
          : {
              type: 'string',
              enum: ['human', 'advisor'],
              description:
                `For op=decision-mode: human permits blocked with a reason. Advisor: ${ADVISOR_GUIDANCE}`
            },
        reason: { type: 'string', description: 'op=update: why a canceled item was closed; optional.' },
        summary: { type: 'string' },
        base: { type: 'string' },
        head: { type: 'string' },
        evidence: { type: 'array', items: { type: 'string' } },
        checklist: {
          type: 'array',
          items: {
            type: 'object',
            properties: { text: { type: 'string' }, done: { type: 'boolean' }, note: { type: 'string' } }
          }
        },
        deliverables: {
          type: 'array',
          description: 'Files the user can open from the panel: path is relative to the project root, or url is an http(s) link. Follow the docs naming rule: a report series numbers its folders 001-<slug> (append-only, never renumbered) with docs/reports/INDEX.md, formats share one stem, a revision replaces its file instead of adding final/v2, and names are ASCII.',
          items: {
            type: 'object',
            properties: { label: { type: 'string' }, path: { type: 'string' }, url: { type: 'string' } }
          }
        },
        architectures: {
          type: 'array',
          description: 'Architecture-card ids listed as linked cards on the expanded work item; clicking opens the card.',
          items: { type: 'string' }
        },
        by: {
          type: 'string',
          description: liteMode
            ? 'Optional recorder label. A gated item still reaches done only when the user accepts it in the Research panel; the tool cannot close it with by "user".'
            : 'Who records this; a gated item needs by: "user" before it can be closed as done.'
        },
        objective: { type: 'string', description: 'op=plan: the project objective; it is the one-line title at the top of the Research panel.' },
        milestone: { type: 'string', description: 'op=plan: the current milestone.' },
        milestones: { type: 'array', items: { type: 'string' }, description: 'op=plan: the milestone list.' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: { schema: {}, render(_args, value) { return renderWorklog(value) } },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) return { error: 'cannot resolve the project directory' }
      const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
      const root = workspaceDirectory(ctx, workspace) ?? cwd
      const op = typeof args.op === 'string' ? args.op : ''
      if (liteMode && isSubagentExecution(exec?.agent) && op !== 'list' && op !== 'get' && op !== 'progress') {
        return { error: 'Temporary subagents do not write the worklog in Research Mode; return your result to the main agent.' }
      }
      if (op === 'init') {
        if (!fs.existsSync(worklogDirs(root).planFile)) writePlan(root, { objective: args.objective })
        return worklogSummary(root)
      }
      if (op === 'list') return worklogSummary(root)
      if (op === 'get') return worklogItem(root, args.id)
      if (op === 'note') return appendProgress(root, { note: args.note, item: args.id, by: args.by })
      if (op === 'progress') return { progress: readProgress(root, typeof args.limit === 'number' ? args.limit : 20) }
      if (op === 'plan') return { plan: writePlan(root, { objective: args.objective, milestone: args.milestone, milestones: args.milestones, next: args.next }) }
      if (op === 'decision-mode') {
        if (liteMode) {
          if (args.blockedMode === 'advisor') {
            return { error: 'decision mode is fixed to human in Research Mode; advisor mode is not available.' }
          }
          if (args.blockedMode === 'human') writeWorklogSettings(root, { blockedMode: 'human' })
          return {
            mode: 'human',
            message: 'Decision mode is fixed to human in Research Mode: record what a blocked item waits for and the next action; ask the user only when their authority is required.'
          }
        }
      if (args.blockedMode === 'human' || args.blockedMode === 'advisor') {
          const next = writeWorklogSettings(root, { blockedMode: args.blockedMode })
          return next.blockedMode === 'advisor'
            ? { mode: 'advisor', message: ADVISOR_GUIDANCE }
            : { mode: 'human', message: "Blockers are the user's call: set the item to blocked and write what it is waiting for." }
        }
        return { mode: readWorklogSettings(root).blockedMode }
      }
      if (op === 'claim') {
        if (liteMode) {
          const owner = typeof args.owner === 'string' && args.owner !== '' ? args.owner : 'self'
          return claimItem(root, { id: args.id, owner, actor: 'solo' }, { blockedMode: 'human' })
        }
        const worker = exec?.agent?.session?.header?.origin === 'subagent'
        return claimItem(root, { id: args.id, owner: args.owner, actor: worker ? 'member' : 'lead' })
      }
      if (op === 'gate') {
        return gateItem(root, args)
      }
      if (op === 'update') {
        // Claim is the single entry into in_progress: it records the owner and
        // keeps the Lead from advancing a member's item without dispatching it.
        const previous = readItem(root, args.id)
        if (liteMode) {
          if (args.owner !== undefined && args.owner !== 'self') {
            return { error: 'Research Mode uses owner "self"; the main agent is the sole owner of every work item.' }
          }
          if (previous?.kind === 'gated' && args.kind === 'internal') {
            return { error: 'A gated item cannot be converted into an internal step to bypass user acceptance.' }
          }
          const kind = args.kind ?? previous?.kind ?? (/^t-/.test(args.id) ? 'gated' : 'internal')
          if (args.status === 'done' && kind === 'gated') {
            return { error: 'A gated item reaches done only when the user accepts it in the Research panel; the worklog tool cannot close it.' }
          }
        }
        if (args.status === 'in_progress') {
          if (previous === undefined || previous.status !== 'in_progress') {
            return { error: 'in_progress is entered only by op=claim with the item owner; use claim, or leave the item in todo for its owner' }
          }
        }
        const input = liteMode && (previous === undefined || previous.owner === '') && args.owner === undefined
          ? { ...args, owner: 'self' }
          : args
        const result = liteMode ? upsertItem(root, input, { blockedMode: 'human' }) : upsertItem(root, input)
        return result
      }
      return { error: `Unknown op "${op}"; expected init, list, get, note, progress, update, claim, gate, plan or decision-mode.` }
    }
  })

  const disposeMigrate = ctx.tools.register({
    name: 'research_migrate',
    description:
      'Move a project from the pre-0.4 layout onto the current one, or check it: ops scan, plan, apply, verify, rollback. Pre-0.4 projects kept a generated markdown mirror at worklog/ (PLAN.md, INDEX.md and one card per gated item) and a generated docs/evidence.md; this tool is the only importer, and it recovers what the old op=init import dropped: card bodies, checklist notes, evidence rows and the plan fields. scan reports what exists and what a run would recover, plus the risks. plan is a dry run: the exact id/title/status mapping, which records are skipped and why, and how many legacy files will be copied; it writes nothing. apply needs confirm: true, copies every legacy file to .research/worklog/legacy/<timestamp>/ before importing anything, keeps the card body verbatim on the JSON item, writes .research/schema.json and .research/migration-report.json, and is idempotent. It never deletes a legacy file: worklog/ and docs/evidence.md stay where they are until the user removes them. verify compares the store against the report; rollback with confirm: true restores the JSON state captured in that backup and removes the schema and report files. A top-level paper/, figures/ or reports/ directory is reported but never moved: docs/paper/, docs/figures/ and reports/ keep working. Show the dry run to the user and get their approval before apply.',
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['scan', 'plan', 'apply', 'verify', 'rollback'], description: 'What to do.' },
        confirm: { type: 'boolean', description: 'apply and rollback only: true after the user reviewed the dry run and approved the change.' },
        backup: { type: 'string', description: 'rollback: the backup directory name under .research/worklog/legacy/; default the newest one.' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: { schema: {}, render(_args, value) { return renderMigrate(value) } },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'cannot resolve the project directory' }
      const op = typeof args.op === 'string' ? args.op : ''
      if (op === 'scan') return scanProject(root)
      if (op === 'plan') return planMigration(root)
      if (op === 'apply') return applyMigration(root, { confirm: args.confirm === true })
      if (op === 'verify') return verifyMigration(root)
      if (op === 'rollback') return rollbackMigration(root, { confirm: args.confirm === true, backup: args.backup })
      return { error: `Unknown op "${op}"; expected scan, plan, apply, verify or rollback.` }
    }
  })

  const disposeState = ctx.tools.register({
    name: 'research_state',
    description:
      'Read the whole ' + (liteMode ? 'project' : 'team') + ' state in one call: the worklog plan, work items with owners and status, the newest progress lines, decisions, design documents, experiments and architecture cards. Use it instead of parsing the worklog by hand; it returns the same records the Research sidebar reads, plus the design documents the sidebar does not render. Runs list every unfinished run first — running, approved not started (the visible launch queue), awaiting approval, planned — then the complete finished history, newest first; runsTotal, openRunsTotal, finishedRunsTotal and finishedRunsShown report the totals.',
    parameters: { type: 'object', properties: {}, additionalProperties: false },
    output: { schema: {}, render(_args, value) { return renderState(value) } },
    async execute(_args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const cwd = exec?.agent?.session?.header?.cwd
      if (typeof cwd !== 'string' || cwd.length === 0) return { error: 'cannot resolve the project directory' }
      const workspace = await workspaceOfSession(ctx, exec?.agent?.session?.id, cwd)
      const root = workspaceDirectory(ctx, workspace) ?? cwd
      const panel = buildPanelState(root)
      return {
        worklog: worklogSummary(root),
        policy:panel.policy, pipeline:panel.pipeline, runtimeInfo:panel.runtimeInfo,
        runs: panel.runs,
        runsTotal: panel.runsTotal,
        openRunsTotal: panel.openRunsTotal,
        finishedRunsTotal: panel.finishedRunsTotal,
        finishedRunsShown: panel.finishedRunsShown,
        designs: panel.designs,
        architectures: panel.architectures,
        decisions: listDecisions(root, 5),
        progress: readProgress(root, 20)
      }
    }
  })

  const disposeDecision = ctx.tools.register({
    name: 'research_decision',
    description: 'Append a dated decision to the project decision log (.research/decisions.jsonl) or list the recent ones. The log is the record; it is not mirrored into a rendered plan file.',
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['append', 'list'] },
        decision: { type: 'string', description: 'append: what was decided.' },
        reason: { type: 'string', description: 'append: why.' },
        commit: { type: 'string', description: 'append: the commit that carries the decision.' },
        by: { type: 'string' },
        limit: { type: 'number', description: 'list: how many recent entries.' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: { schema: {}, render(_args, value) { return renderDecision(value) } },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'cannot resolve the project directory' }
      if (args.op === 'list') return { decisions: listDecisions(root, typeof args.limit === 'number' ? args.limit : 20) }
      if (args.op === 'append') return appendDecision(root, args)
      return { error: 'op must be append or list' }
    }
  })

  const disposeEvidence = ctx.tools.register({
    name: 'research_evidence',
    description: 'Record or list evidence claims for the paper and the worklog: claim, source, locator, strength. Stored in .research/evidence.jsonl, which is the record; no markdown evidence table is generated, so cite the file or the claim directly.',
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['append', 'list'] },
        claim: { type: 'string' },
        source: { type: 'string', description: 'Paper, dataset, run id or Zotero ref.' },
        locator: { type: 'string', description: 'Page, section, table or path.' },
        strength: { type: 'string', enum: ['strong', 'moderate', 'weak'] },
        by: { type: 'string' },
        limit: { type: 'number' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: { schema: {}, render(_args, value) { return renderEvidence(value) } },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'cannot resolve the project directory' }
      if (args.op === 'list') return { evidence: listEvidence(root, typeof args.limit === 'number' ? args.limit : 40) }
      if (args.op === 'append') return appendEvidence(root, args)
      return { error: 'op must be append or list' }
    }
  })

  const disposeDesign = ctx.tools.register({
    name: 'research_design',
    description: 'Create, update or list the machine fields of a design document: question, hypotheses, metrics, budget, status and doc path (defaults to docs/design/<id>.md, created with a "## Question" heading when missing). The prose stays in that one markdown document, named after its design id: revise it in place instead of writing a copy under another name.',
    parameters: {
      type: 'object',
      properties: {
        op: { type: 'string', enum: ['list', 'get', 'save'] },
        id: { type: 'string' },
        title: { type: 'string' },
        question: { type: 'string' },
        hypotheses: { type: 'array', items: { type: 'string' } },
        metrics: { type: 'array', items: { type: 'string' } },
        budget: { type: 'string' },
        status: { type: 'string', enum: ['draft', 'approved', 'active', 'closed', 'rejected', 'superseded', 'canceled'] },
        architectures: { type:'array', items:{type:'string'}, description:'Complete list of linked card IDs. Closing, rejecting or superseding a design retires unshared cards when auto-archive is on.' },
        doc: { type: 'string' }
      },
      required: ['op'],
      additionalProperties: false
    },
    output: { schema: {}, render(_args, value) { return renderDesign(value) } },
    async execute(args, exec) {
      await ensureTeamMode(ctx, exec?.agent)
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'cannot resolve the project directory' }
      if (args.op === 'list') return { designs: listDesigns(root) }
      if (args.op === 'get') {
        const design = readDesign(root, args.id)
        return design === undefined ? { error: `no design "${String(args.id)}"` } : design
      }
      if (args.op === 'save') return saveDesign(root, args)
      return { error: 'op must be list, get or save' }
    }
  })

  return () => {
    disposeLeadGuard()
    disposeTeamMode()
    disposeDesign()
    disposeEvidence()
    disposeDecision()
    disposeMigrate()
    disposeState()
    disposeWorklog()
    disposeExperiment()
    disposeArchitecture()
    disposePanel()
    disposeScope()
    disposeInit()
    disposeTool()
    disposeSection()
  }
}
