/**
 * Worklog store.
 *
 * The machine state of a research project lives in `.research/`, the single
 * internal root the team writes:
 *
 *   .research/worklog/plan.json            plan header (objective, milestone, next, …)
 *   .research/worklog/items/<id>.json      one work item per file
 *   .research/worklog/PROGRESS.md          append-only progress log, English
 *   .research/decisions.jsonl              append-only decision log
 *   .research/evidence.jsonl               append-only evidence log
 *   .research/designs/<id>.json            machine fields of a design document
 *
 * There is no generated mirror any more: an earlier release wrote
 * `worklog/PLAN.md`, `worklog/INDEX.md` and one card per gated item, and those
 * files were a lossy second copy of this state. `docs/` holds user-facing
 * deliverables only, so nothing here is projected into it.
 *
 * Every function takes the project root.
 */

import fs from 'node:fs'
import path from 'node:path'
import { isRetired, retireLinks } from './architecture-life.js'
import { sanitizeCardId, readArchitectureCard } from './architecture-store.js'

export const ITEM_STATUSES = Object.freeze(['todo', 'in_progress', 'in_review', 'blocked', 'done', 'canceled'])
export const ITEM_KINDS = Object.freeze(['gated', 'internal'])
export const DECISION_MODES = Object.freeze(['human', 'advisor'])
export const ADVISOR_GUIDANCE = 'No new blocked status. For research choices, members send options and evidence to the Lead. The Lead consults the advisor, records the decision with research_decision, then uses research_worklog op=update to write the agreed next step and return actionable work to todo or cancel obsolete work. Keep user-only approvals with the user.'

function worklogSettingsPath(root) {
  return path.join(root, '.research', 'worklog', 'settings.json')
}

export function readWorklogSettings(root) {
  try {
    const parsed = JSON.parse(fs.readFileSync(worklogSettingsPath(root), 'utf8'))
    return { blockedMode: parsed !== null && parsed.blockedMode === 'advisor' ? 'advisor' : 'human' }
  } catch (error) {
    return { blockedMode: 'human' }
  }
}

export function writeWorklogSettings(root, settings = {}) {
  const file = worklogSettingsPath(root)
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const blockedMode = settings.blockedMode === 'advisor' ? 'advisor' : 'human'
  const temp = `${file}.tmp-${process.pid}`
  fs.writeFileSync(temp, `${JSON.stringify({ blockedMode }, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return { blockedMode }
}

/** Allowed status moves. `done` and `canceled` are terminal; a reopen goes through the user. */
export const ITEM_TRANSITIONS = Object.freeze({
  todo: ['in_progress', 'in_review', 'blocked', 'canceled'],
  in_progress: ['in_review', 'blocked', 'todo', 'canceled'],
  in_review: ['done', 'in_progress', 'blocked', 'canceled'],
  blocked: ['in_progress', 'todo', 'canceled'],
  done: [],
  canceled: []
})

const STATUS_ORDER = { in_progress: 0, in_review: 1, blocked: 2, todo: 3, done: 4, canceled: 5 }

const STATE_DIR = '.research'
const WORKLOG_REL = path.join(STATE_DIR, 'worklog')
const ITEMS_REL = path.join(WORKLOG_REL, 'items')
const PLAN_REL = path.join(WORKLOG_REL, 'plan.json')
const PROGRESS_REL = path.join(WORKLOG_REL, 'PROGRESS.md')
const DECISIONS_REL = path.join(STATE_DIR, 'decisions.jsonl')
const EVIDENCE_REL = path.join(STATE_DIR, 'evidence.jsonl')
const DESIGNS_REL = path.join(STATE_DIR, 'designs')

const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/

function nowDay() {
  return new Date().toISOString().slice(0, 10)
}

function nowIso() {
  return new Date().toISOString()
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

function readJson(file, fallback) {
  const text = readText(file)
  if (text.trim() === '') return fallback
  try {
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

function writeAtomic(file, text) {
  ensureDir(path.dirname(file))
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, text, 'utf8')
  fs.renameSync(tmp, file)
}

function writeJson(file, value) {
  writeAtomic(file, `${JSON.stringify(value, null, 2)}\n`)
}

function appendJsonl(file, value) {
  ensureDir(path.dirname(file))
  fs.appendFileSync(file, `${JSON.stringify(value)}\n`, 'utf8')
}

/** Append one JSON line to an internal log; used by the migration importer too. */
export function appendJsonlLine(file, value) {
  appendJsonl(file, value)
}

function readJsonl(file, limit = 0) {
  const rows = []
  for (const line of readText(file).split(/\r?\n/)) {
    const trimmed = line.trim()
    if (trimmed === '') continue
    try {
      rows.push(JSON.parse(trimmed))
    } catch {}
  }
  return limit > 0 ? rows.slice(-limit) : rows
}

function short(value, max = 200) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim()
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

function cell(value) {
  return short(value, 120).replace(/\|/g, '\\|')
}

export function validItemId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value) ? value : undefined
}

export function worklogDirs(root) {
  return {
    state: path.join(root, STATE_DIR),
    worklog: path.join(root, WORKLOG_REL),
    items: path.join(root, ITEMS_REL),
    planFile: path.join(root, PLAN_REL),
    progress: path.join(root, PROGRESS_REL),
    legacy: path.join(root, WORKLOG_REL, 'legacy'),
    decisions: path.join(root, DECISIONS_REL),
    evidence: path.join(root, EVIDENCE_REL),
    designs: path.join(root, DESIGNS_REL)
  }
}

export function readPlan(root) {
  const dirs = worklogDirs(root)
  const plan = readJson(dirs.planFile, null)
  if (plan === null) return { objective: '', milestone: '', milestones: [], next: '', updated: '' }
  return {
    objective: typeof plan.objective === 'string' ? plan.objective : '',
    milestone: typeof plan.milestone === 'string' ? plan.milestone : '',
    milestones: Array.isArray(plan.milestones) ? plan.milestones.map((m) => short(m, 200)) : [],
    next: typeof plan.next === 'string' ? plan.next : '',
    updated: typeof plan.updated === 'string' ? plan.updated : ''
  }
}

export function listItems(root) {
  const dirs = worklogDirs(root)
  const items = []
  let names = []
  try {
    names = fs.readdirSync(dirs.items).filter((name) => name.endsWith('.json'))
  } catch {}
  for (const name of names) {
    const parsed = readJson(path.join(dirs.items, name), null)
    if (parsed === null || typeof parsed.id !== 'string') continue
    items.push(normalizeItem(parsed))
  }
  items.sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9) || String(b.updated).localeCompare(String(a.updated)))
  return items
}

/** Steps that still keep a gated item from being reviewable. */
function openStepsOf(root, id) {
  return listItems(root).filter(
    (entry) => entry.parent === id && entry.status !== 'done' && entry.status !== 'canceled'
  )
}

function architectureIds(value) {
  return Array.isArray(value) ? [...new Set(value.map(sanitizeCardId).filter(Boolean))] : []
}

// Never mistake a malformed patch or a misspelled successor for retirement.
function linkError(root,kind,previous,value,status) {
  const before = previous?.architectures ?? []
  if (before.length && value !== undefined && (!Array.isArray(value) || value.some(id => !sanitizeCardId(id)))) {
    return 'Check the replacement architecture IDs.'
  }
  const ids = architectureIds(value ?? before)
  const replacing = before.some(id => !ids.includes(id))
  for (const id of ids) {
    const added = !before.includes(id)
    if (isRetired(kind,status)) {
      if (added && previous?.id) return 'Link a successor to its own active record before closing the old one.'
      continue
    }
    if (!added && !isRetired(kind,previous?.status)) continue
    const card = readArchitectureCard(root,id)
    if (card?.archived) return `Restore architecture ${id} before linking it to active work.`
    if (replacing && card?.id !== id) return `Check the replacement architecture ID: ${id}.`
  }
}

function normalizeItem(input) {
  const status = ITEM_STATUSES.includes(input.status) ? input.status : 'todo'
  const kind = ITEM_KINDS.includes(input.kind) ? input.kind : 'internal'
  return {
    id: String(input.id),
    title: short(input.title, 160),
    owner: short(input.owner, 40),
    status,
    kind,
    created: short(input.created, 32),
    updated: short(input.updated, 10),
    next: short(input.next, 300),
    blocked: short(input.blocked, 300),
    reason: short(input.reason, 300),
    parent: short(input.parent, 64),
    summary: short(input.summary, 1200),
    base: short(input.base, 64),
    head: short(input.head, 64),
    evidence: Array.isArray(input.evidence) ? input.evidence.map((e) => short(e, 300)).slice(0, 40) : [],
    history: Array.isArray(input.history)
      ? input.history
          .map((entry) => ({
            at: short(entry?.at, 32),
            from: ITEM_STATUSES.includes(entry?.from) ? entry.from : '',
            to: ITEM_STATUSES.includes(entry?.to) ? entry.to : '',
            by: short(entry?.by, 40)
          }))
          .slice(-40)
      : [],
    deliverables: Array.isArray(input.deliverables)
      ? input.deliverables
          .map((entry) => ({
            label: short(entry?.label, 80),
            path: short(entry?.path, 300),
            url: short(entry?.url, 500)
          }))
          .filter((entry) => entry.path.length > 0 || entry.url.length > 0)
          .slice(0, 20)
      : [],
    architectures: architectureIds(input.architectures),
    checklist: Array.isArray(input.checklist)
      ? input.checklist.map((entry) => ({
          text: short(entry?.text, 300),
          done: entry?.done === true,
          note: short(entry?.note, 400)
        }))
      : []
  }
}

export function readItem(root, id) {
  const safe = validItemId(id)
  if (safe === undefined) return undefined
  const parsed = readJson(path.join(worklogDirs(root).items, `${safe}.json`), null)
  return parsed === null ? undefined : normalizeItem(parsed)
}

const PROGRESS_HEADER = `# Progress

Append-only log of what the team did, in English, one line per entry. The
machine state in plan.json and items/ is the record; this file is the running
narrative an agent reads to resume. Written by research_worklog op=note, never
hand-edited, never rewritten.
`

/**
 * Append one line to the team's internal progress log. The log is the only
 * markdown file the tools write: it is not a projection of the worklog (no
 * PLAN/INDEX/card mirror exists any more), it records process the JSON fields
 * do not carry, and it is never rewritten, so reading its tail is cheap and it
 * diffs cleanly.
 */
export function appendProgress(root, input = {}) {
  const note = short(input.note, 600)
  if (note === '') return { error: 'note is required' }
  const item = validItemId(input.item) ?? ''
  const entry = {
    at: nowIso(),
    item,
    by: short(input.by, 40),
    note
  }
  const file = worklogDirs(root).progress
  ensureDir(path.dirname(file))
  const line = `- ${entry.at} · ${item === '' ? 'team' : item}${entry.by === '' ? '' : ` · ${entry.by}`} · ${note.replace(/\s+/g, ' ').trim()}\n`
  if (!fs.existsSync(file)) fs.writeFileSync(file, `${PROGRESS_HEADER}\n`, 'utf8')
  fs.appendFileSync(file, line, 'utf8')
  return { entry }
}

/** The last `limit` progress lines, in file order, without the header. */
export function readProgress(root, limit = 40) {
  const lines = readText(worklogDirs(root).progress)
    .split(/\r?\n/)
    .filter((line) => line.startsWith('- '))
  return limit > 0 ? lines.slice(-limit) : lines
}

export function writePlan(root, patch = {}) {
  const dirs = worklogDirs(root)
  const current = readPlan(root)
  const plan = {
    objective: typeof patch.objective === 'string' ? short(patch.objective, 400) : current.objective,
    milestone: typeof patch.milestone === 'string' ? short(patch.milestone, 200) : current.milestone,
    milestones: Array.isArray(patch.milestones) ? patch.milestones.map((m) => short(m, 200)).slice(0, 40) : current.milestones,
    next: typeof patch.next === 'string' ? short(patch.next, 400) : current.next,
    updated: nowDay()
  }
  writeJson(dirs.planFile, plan)
  return plan
}

export function upsertItem(root, input = {}, options = {}) {
  const dirs = worklogDirs(root)
  const id = validItemId(input.id)
  if (id === undefined) return { error: 'id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}' }
  const previous = readItem(root, id)
  const status = input.status === undefined ? previous?.status ?? 'todo' : input.status
  const invalidLinks = linkError(root,'item',previous,input.architectures,status)
  if (invalidLinks) return {error:invalidLinks}
  if (!ITEM_STATUSES.includes(status)) {
    return { error: `status must be one of ${ITEM_STATUSES.join(', ')}` }
  }
  const guardKind = input.kind ?? previous?.kind ?? (/^t-/.test(id) ? 'gated' : 'internal')
  if (!ITEM_KINDS.includes(guardKind)) {
    return { error: `kind must be one of ${ITEM_KINDS.join(', ')}` }
  }
  const parent = short(input.parent === undefined ? previous?.parent : input.parent, 64)
  if (parent !== '' && validItemId(parent) === undefined) {
    return { error: 'parent must be a valid work item id' }
  }
  if (parent === id) {
    return { error: `"${id}" cannot be its own parent` }
  }
  if (guardKind === 'gated' && parent !== '') {
    return { error: `"${id}" is gated and cannot have a parent; it is a top-level deliverable` }
  }
  if (guardKind === 'internal' && parent === '') {
    return {
      error:
        `an internal step needs a gated parent: pass parent=<gated item id>, or create it with kind=gated for a standalone deliverable`
    }
  }
  let parentItem
  if (parent !== '') {
    parentItem = readItem(root, parent)
    if (parentItem === undefined) {
      return { error: `no work item "${parent}" to serve as the gated parent of "${id}"` }
    }
    if (parentItem.kind !== 'gated') {
      return { error: `"${parent}" is internal; an internal step can only serve a gated item` }
    }
    if (parentItem.parent !== '') {
      return { error: `"${parent}" is itself a step; a work item hierarchy is at most one level` }
    }
  }
  const openStatus = status !== 'done' && status !== 'canceled'
  if (parentItem !== undefined && openStatus && (parentItem.status === 'done' || parentItem.status === 'canceled')) {
    return {
      error: `"${parent}" is ${parentItem.status}; a closed work item cannot take an open step — create a new gated item for this follow-up`
    }
  }
  if (previous !== undefined && previous.kind === 'gated' && guardKind !== 'gated') {
    const steps = listItems(root).filter((entry) => entry.parent === id)
    if (steps.length > 0) {
      return {
        error: `"${id}" has ${steps.length} step${steps.length === 1 ? '' : 's'}; only a gated item can hold steps`
      }
    }
  }
  if (input.status === 'done' && guardKind === 'gated' && input.by !== 'user') {
    return {
      error:
        'done belongs to the user: a gated item is accepted from the Research panel; an internal step can be closed by its owner'
    }
  }
  const enteringBlocked = status === 'blocked' && (previous === undefined || previous.status !== 'blocked')
  const blockedMode = options?.blockedMode ?? readWorklogSettings(root).blockedMode
  if (enteringBlocked && blockedMode === 'advisor') {
    return {
      error: `Research-only blocked decisions go to the advisor via the Lead. ${ADVISOR_GUIDANCE}`
    }
  }
  const history = previous !== undefined && Array.isArray(previous.history) ? [...previous.history] : []
  if (previous !== undefined && status !== previous.status) {
    const allowed = ITEM_TRANSITIONS[previous.status] ?? []
    if (!allowed.includes(status)) {
      return {
        error: `cannot move "${id}" from ${previous.status} to ${status}; allowed from ${previous.status}: ${allowed.join(', ') || 'none'}`
      }
    }
    if (status === 'blocked' && short(input.blocked ?? previous.blocked, 300) === '') {
      return { error: 'blocked needs a reason: pass blocked with what the item is waiting for' }
    }
    if (status === 'in_review') {
      const steps = openStepsOf(root, id)
      if (steps.length > 0) {
        const listed = steps.slice(0, 5).map((entry) => `${entry.id} (${entry.status})`).join(', ')
        const rest = steps.length > 5 ? `, +${steps.length - 5} more` : ''
        return {
          error: `"${id}" still has ${steps.length} open step${steps.length === 1 ? '' : 's'}: ${listed}${rest}; close them before it goes to in_review`
        }
      }
    }
    history.push({ at: nowIso(), from: previous.status, to: status, by: short(input.by ?? input.owner ?? previous.owner, 40) })
  }
  const item = normalizeItem({
    ...previous,
    ...input,
    id,
    status,
    architectures: input.architectures ?? previous?.architectures,
    history,
    kind: input.kind ?? previous?.kind ?? (/^t-/.test(id) ? 'gated' : 'internal'),
    created: previous?.created ?? (typeof input.created === 'string' && input.created !== '' ? input.created : nowIso()),
    updated: nowDay(),
    title: input.title ?? previous?.title ?? '',
    owner: input.owner ?? previous?.owner ?? '',
    next: input.next ?? previous?.next ?? '',
    blocked: input.blocked ?? previous?.blocked ?? '',
    reason: input.reason ?? previous?.reason ?? '',
    evidence: input.evidence ?? previous?.evidence ?? [],
    checklist: input.checklist ?? previous?.checklist ?? []
  })
  if (item.title === '') return { error: 'title is required when creating an item' }
  // A step added to an item already in review voids that review: the user would
  // otherwise accept a gate that does not cover the new step. Return the parent
  // to in_progress first so the panel never shows an open step under a gate in
  // review. The child can only be written after the parent write succeeds.
  let reopened
  if (parentItem !== undefined && openStatus && parentItem.status === 'in_review') {
    reopened = upsertItem(root, {
      ...parentItem,
      id: parent,
      status: 'in_progress',
      by: short(input.by ?? input.owner ?? 'worklog', 40)
    })
    if (reopened.error !== undefined) return { error: reopened.error }
  }
  writeJson(path.join(dirs.items, `${id}.json`), item)
  return {
    item,
    ...retireLinks(root,'item',previous,item),
    created: previous === undefined,
    ...(reopened === undefined ? {} : { reopened: reopened.item })
  }
}

export function claimItem(root, input = {}, options = {}) {
  const id = validItemId(input.id)
  if (id === undefined) return { error: 'id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}' }
  const owner = short(input.owner, 40)
  if (owner === '') return { error: 'owner is required' }
  const previous = readItem(root, id)
  if (previous === undefined) return { error: `no work item "${id}"; create it with op=update first` }
  if (previous.owner !== '' && previous.owner !== owner) {
    return { error: `"${id}" is owned by ${previous.owner} (${previous.status}); only its owner may claim it` }
  }
  // The root agent is the Lead. It may claim integration work of its own, but
  // never a specialist item: dispatch it to the owning role instead. Without
  // this check the old todo exception let the Lead pass owner=<role>, move the
  // item to in_progress, and do the work itself.
  if (input.actor === 'solo' && owner !== 'self') {
    return { error: `the main agent of Research Mode may claim only owner=self items; "${id}" belongs to ${owner}` }
  }
  if (input.actor === 'lead' && owner !== 'lead') {
    return { error: `the Lead may only claim an item it owns (owner=lead); "${id}" belongs to ${owner} work — dispatch it to ${owner} instead` }
  }
  const claimed = upsertItem(root, { ...previous, id, owner, status: 'in_progress' }, options)
  if (claimed.error !== undefined || claimed.item === undefined) return claimed
  // A step can be the first part of a gated item to start.  If its parent is
  // still todo, a panel showing a running step under a not-started gate is a
  // contradictory state; start the parent too, without changing its owner.
  const parentId = claimed.item.parent
  if (parentId !== '') {
    const parent = readItem(root, parentId)
    if (parent !== undefined && parent.status === 'todo') {
      upsertItem(root, { ...parent, status: 'in_progress', by: owner }, options)
    }
  }
  return claimed
}

export function gateItem(root, input = {}) {
  const id = validItemId(input.id)
  if (id === undefined) return { error: 'id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}' }
  const previous = readItem(root, id)
  if (previous === undefined) return { error: `no work item "${id}"` }
  const checklist = Array.isArray(input.checklist) ? input.checklist : previous.checklist
  const evidence = Array.isArray(input.evidence) ? input.evidence : previous.evidence
  const hasEvidence =
    evidence.length > 0 || checklist.some((entry) => entry?.done === true && short(entry?.note, 400) !== '')
  if (!hasEvidence) {
    return { error: 'a gate needs evidence: record at least one evidence entry, or a checklist item with a note' }
  }
  return upsertItem(root, {
    ...previous,
    id,
    kind: 'gated',
    status: 'in_review',
    summary: input.summary ?? previous.summary,
    base: input.base ?? previous.base,
    head: input.head ?? previous.head,
    checklist,
    evidence: Array.isArray(input.evidence) ? [...previous.evidence, ...input.evidence] : previous.evidence,
    next: input.next ?? previous.next
  })
}

/**
 * The user's own decision on a gated item, taken from the Research panel:
 * `accept` moves it to done, `return` sends it back to in_progress with the reason.
 * The model cannot take this action through its tools.
 * @param {string} root
 * @param {{ id?: string, decision?: string, reason?: string }} input
 */
export function decideItem(root, input = {}) {
  const id = validItemId(input.id)
  if (id === undefined) return { error: 'id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}' }
  const previous = readItem(root, id)
  if (previous === undefined) return { error: `no work item "${id}"` }
  if (previous.status !== 'in_review') {
    return { error: `"${id}" is ${previous.status}; only an item in in_review can be accepted or returned` }
  }
  if (typeof previous.parent === 'string' && previous.parent.length > 0) {
    return { error: `"${id}" is a step inside "${previous.parent}"; accept that item and the step is covered` }
  }
  if (previous.kind !== 'gated') {
    return { error: `"${id}" is an internal step; its owner closes it with done, the panel does not accept it` }
  }
  const decision = input.decision
  if (decision !== 'accept' && decision !== 'return') {
    return { error: 'decision must be "accept" or "return"' }
  }
  if (decision === 'accept') {
    const steps = openStepsOf(root, id)
    if (steps.length > 0) {
      const listed = steps.slice(0, 5).map((entry) => `${entry.id} (${entry.status})`).join(', ')
      const rest = steps.length > 5 ? `, +${steps.length - 5} more` : ''
      return {
        error: `"${id}" still has ${steps.length} open step${steps.length === 1 ? '' : 's'}: ${listed}${rest}; finish them or return it to in_progress instead of accepting it`
      }
    }
  }
  return upsertItem(root, {
    ...previous,
    id,
    status: decision === 'accept' ? 'done' : 'in_progress',
    by: 'user',
    next: decision === 'return' ? short(input.reason ?? '退回：补充后再提交', 200) : previous.next
  })
}

export function appendDecision(root, input = {}) {
  const decision = short(input.decision, 400)
  if (decision === '') return { error: 'decision is required' }
  const entry = {
    at: nowIso(),
    decision,
    reason: short(input.reason, 400),
    commit: short(input.commit, 64),
    by: short(input.by, 40)
  }
  appendJsonl(worklogDirs(root).decisions, entry)
  return { decision: entry }
}

export function listDecisions(root, limit = 20) {
  return readJsonl(worklogDirs(root).decisions, limit)
}

export function appendEvidence(root, input = {}) {
  const claim = short(input.claim, 400)
  if (claim === '') return { error: 'claim is required' }
  const entry = {
    at: nowIso(),
    claim,
    source: short(input.source, 300),
    locator: short(input.locator, 200),
    strength: short(input.strength, 40),
    by: short(input.by, 40)
  }
  appendJsonl(worklogDirs(root).evidence, entry)
  return { evidence: entry }
}

export function listEvidence(root, limit = 40) {
  return readJsonl(worklogDirs(root).evidence, limit)
}

export function readDesign(root, id) {
  const safe = validItemId(id)
  if (safe === undefined) return undefined
  const parsed = readJson(path.join(worklogDirs(root).designs, `${safe}.json`), null)
  if (parsed === null) return undefined
  return {
    id: safe,
    title: short(parsed.title, 200),
    question: short(parsed.question, 400),
    hypotheses: Array.isArray(parsed.hypotheses) ? parsed.hypotheses.map((h) => short(h, 300)) : [],
    metrics: Array.isArray(parsed.metrics) ? parsed.metrics.map((h) => short(h, 120)) : [],
    budget: short(parsed.budget, 200),
    status: short(parsed.status, 40) || 'draft',
    architectures: architectureIds(parsed.architectures),
    doc: short(parsed.doc, 200),
    updated: short(parsed.updated, 10)
  }
}

export function listDesigns(root) {
  const dir = worklogDirs(root).designs
  let names = []
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  } catch {}
  return names.map((name) => readDesign(root, name.slice(0, -5))).filter((value) => value !== undefined)
}

export function saveDesign(root, input = {}) {
  const id = validItemId(input.id)
  if (id === undefined) return { error: 'id must match [A-Za-z0-9][A-Za-z0-9._-]{0,63}' }
  const previous = readDesign(root, id) ?? {}
  const invalidLinks = linkError(root,'design',previous,input.architectures,input.status ?? previous.status)
  if (invalidLinks) return {error:invalidLinks}
  const design = {
    id,
    title: input.title === undefined ? previous.title ?? '' : short(input.title, 200),
    question: input.question === undefined ? previous.question ?? '' : short(input.question, 400),
    hypotheses: Array.isArray(input.hypotheses) ? input.hypotheses.map((h) => short(h, 300)) : previous.hypotheses ?? [],
    metrics: Array.isArray(input.metrics) ? input.metrics.map((h) => short(h, 120)) : previous.metrics ?? [],
    budget: input.budget === undefined ? previous.budget ?? '' : short(input.budget, 200),
    status: input.status === undefined ? previous.status ?? 'draft' : short(input.status, 40),
    architectures: architectureIds(input.architectures ?? previous.architectures),
    doc: input.doc === undefined ? previous.doc ?? `docs/design/${id}.md` : short(input.doc, 200),
    updated: nowDay()
  }
  if (design.title === '') return { error: 'title is required' }
  writeJson(path.join(worklogDirs(root).designs, `${id}.json`), design)
  const docPath = path.join(root, design.doc)
  if (!fs.existsSync(docPath) && design.doc.endsWith('.md')) {
    ensureDir(path.dirname(docPath))
    writeAtomic(docPath, `# ${design.title}\n\n## Question\n\n${design.question || 'TODO'}\n\n## Notes\n\n`)
  }
  return { ...design, ...retireLinks(root,'design',previous,design) }
}

export function worklogSummary(root) {
  const items = listItems(root)
  const counts = {}
  for (const item of items) counts[item.status] = (counts[item.status] ?? 0) + 1
  return {
    plan: readPlan(root),
    items,
    counts,
    decisions: listDecisions(root, 10),
    evidenceCount: listEvidence(root).length,
    designs: listDesigns(root)
  }
}

/* Recent activity is a read-only merge of the four append-only trails the
 * worklog already keeps. Newest first; history entries are never rewritten. */
export function listActivity(root, limit = 30) {
  const events = []
  for (const line of readProgress(root, 40)) {
    const match = line.match(/^-\s+(\S+)\s+·\s+([^·]+?)(?:\s+·\s+([^·]+?))?\s+·\s+(.+)$/)
    if (!match) continue
    events.push({
      type: 'progress',
      at: match[1],
      ref: match[2].trim(),
      by: match[3] ? match[3].trim() : '',
      summary: match[4].trim()
    })
  }
  for (const decision of listDecisions(root, 20)) {
    events.push({
      type: 'decision',
      at: decision.at || '',
      ref: decision.commit || 'decision',
      by: decision.by || '',
      summary: String(decision.decision || '') + (decision.reason ? ` — ${decision.reason}` : '')
    })
  }
  for (const evidence of listEvidence(root, 20)) {
    events.push({
      type: 'evidence',
      at: evidence.at || '',
      ref: evidence.source || 'evidence',
      by: evidence.by || '',
      summary: evidence.claim || ''
    })
  }
  for (const item of listItems(root)) {
    for (const change of Array.isArray(item.history) ? item.history : []) {
      events.push({
        type: 'status',
        at: change.at || '',
        ref: item.id,
        by: change.by || '',
        summary: `${change.from || 'new'} -> ${change.to}`
      })
    }
  }
  events.sort((a, b) => String(b.at).localeCompare(String(a.at)))
  const cap = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 30
  return events.slice(0, cap)
}
