/**
 * One-time migration from the pre-0.4 layout to the two-root layout.
 *
 * The old layout wrote a generated markdown mirror at the project root:
 * `worklog/PLAN.md`, `worklog/INDEX.md` and one `worklog/<id>.md` card per
 * gated item, plus `docs/evidence.md`. Those files are the only place some
 * projects keep their item bodies, checklist notes and evidence table, so the
 * migration reads them as a data source instead of discarding them as a stale
 * projection.
 *
 * Nothing here deletes or rewrites an original. Every legacy file is copied
 * into `.research/worklog/legacy/<stamp>/` before anything is imported, the
 * originals stay where they are for the user to remove, and rollback restores
 * the JSON state captured in that same stamp.
 */

import fs from 'node:fs'
import path from 'node:path'

import { ITEM_STATUSES, appendJsonlLine, validItemId } from './worklog.js'

export const SCHEMA_FILE = path.join('.research', 'schema.json')
export const REPORT_FILE = path.join('.research', 'migration-report.json')
export const SCHEMA_VERSION = 2

const LEGACY_PLAN = path.join('worklog', 'PLAN.md')
const LEGACY_INDEX = path.join('worklog', 'INDEX.md')
const LEGACY_EVIDENCE = path.join('docs', 'evidence.md')
const BODY_MARKER = '<!-- research-worklog:body -->'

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

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true })
}

function writeJson(file, value) {
  ensureDir(path.dirname(file))
  const temp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
}

function copyInto(from, to) {
  if (!exists(from)) return
  ensureDir(path.dirname(to))
  fs.copyFileSync(from, to)
}

function exists(file) {
  try {
    return fs.statSync(file).isFile()
  } catch {
    return false
  }
}

function isDir(dir) {
  try {
    return fs.statSync(dir).isDirectory()
  } catch {
    return false
  }
}

function listNames(dir, filter) {
  try {
    return fs.readdirSync(dir).filter(filter).sort()
  } catch {
    return []
  }
}

function stamp() {
  return new Date().toISOString().replace(/[-:]/g, '').replace(/\..+$/, '').replace('T', '-')
}

function cardNames(root) {
  return listNames(path.join(root, 'worklog'), (name) => (
    name.endsWith('.md') && name !== 'PLAN.md' && name !== 'INDEX.md'
  ))
}

/* ------------------------------------------------------------------ */
/* Legacy readers                                                     */
/* ------------------------------------------------------------------ */

export function readLegacyPlan(root) {
  const text = readText(path.join(root, LEGACY_PLAN))
  const pick = (key) => {
    const match = text.match(new RegExp(`^\\s*-?\\s*${key}\\s*:\\s*(.*)$`, 'm'))
    return match === null ? '' : match[1].trim()
  }
  const milestones = []
  const section = text.match(/##+\s*Milestones?\s*\n([\s\S]*?)(?:\n##+|\s*$)/i)
  if (section !== null) {
    for (const line of section[1].split(/\r?\n/)) {
      const match = line.match(/^\s*[-*]\s+(.+)$/)
      if (match !== null) milestones.push(match[1].trim())
    }
  }
  return {
    objective: pick('objective'),
    milestone: pick('milestone'),
    milestones: milestones.slice(0, 40),
    next: pick('next')
  }
}

/** Rows of the generated INDEX table: id, title, owner, status, updated, next. */
export function readLegacyIndex(root) {
  const rows = []
  for (const line of readText(path.join(root, LEGACY_INDEX)).split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) continue
    const cells = trimmed.split('|').map((part) => part.trim())
    if (cells.length < 7) continue
    if (cells[1] === '' || cells[1] === 'id' || /^-{2,}$/.test(cells[1])) continue
    rows.push({
      id: cells[1],
      title: cells[2],
      owner: cells[3],
      status: cells[4],
      updated: cells[5],
      next: cells[6]
    })
  }
  return rows
}

/**
 * Parse one generated card. The card holds the body, checklist notes and
 * evidence that never reached the JSON store, which is the whole reason this
 * migration exists.
 */
export function readLegacyCard(file) {
  const text = readText(file)
  if (text.trim() === '') return undefined
  const heading = text.match(/^#\s+(.+?)\s+—\s+(.+)$/m)
  const meta = (key) => {
    const match = text.match(new RegExp(`^\\s*-\\s*${key}\\s*:\\s*(.*)$`, 'm'))
    return match === null ? '' : match[1].trim()
  }
  const section = (name) => {
    // The `m` flag makes `$` match every line end, which would cut the capture
    // at the first checklist line; the explicit end-of-input lookahead is the
    // only end anchor that means the end of the text here.
    const match = text.match(new RegExp(`^##+\\s*${name}\\s*\\n([\\s\\S]*?)(?=\\n##+\\s|\\n<!--|(?![\\s\\S]))`, 'im'))
    return match === null ? '' : match[1].trim()
  }
  const checklist = []
  for (const line of section('Checklist').split(/\r?\n/)) {
    const match = line.match(/^\s*[-*]\s+\[([ xX])\]\s+(.+)$/)
    if (match === null) continue
    const body = match[2].trim()
    const split = body.split(/\s+—\s+/)
    checklist.push({
      text: split[0],
      done: match[1].toLowerCase() === 'x',
      note: split.length > 1 ? split.slice(1).join(' — ') : ''
    })
  }
  const evidence = section('Evidence')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*]\s+/, '').trim())
    .filter((line) => line !== '')
  const architectures = section('Architecture cards')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-*]\s+/, '').trim().toLowerCase())
    .filter((line) => /^[a-z0-9][a-z0-9_-]{0,63}$/.test(line))
  const markerAt = text.indexOf(BODY_MARKER)
  const body = markerAt === -1 ? '' : text.slice(markerAt + BODY_MARKER.length).trim()
  return {
    id: meta('id') || (heading === null ? path.basename(file, '.md') : heading[1]),
    title: heading === null ? '' : heading[2].trim(),
    owner: meta('owner'),
    status: meta('status').toLowerCase(),
    updated: meta('updated'),
    next: meta('next'),
    blocked: meta('blocked'),
    summary: section('Current state'),
    checklist,
    evidence,
    architectures,
    body
  }
}

/** The rows of the generated evidence table. */
export function readLegacyEvidence(root) {
  const rows = []
  for (const line of readText(path.join(root, LEGACY_EVIDENCE)).split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('|')) continue
    const cells = trimmed.split('|').map((part) => part.trim())
    if (cells.length < 6) continue
    if (cells[1] === '' || cells[1] === 'claim' || /^-{2,}$/.test(cells[1])) continue
    rows.push({
      claim: cells[1],
      source: cells[2],
      locator: cells[3],
      strength: cells[4],
      at: cells[5]
    })
  }
  return rows
}

/* ------------------------------------------------------------------ */
/* scan / plan                                                        */
/* ------------------------------------------------------------------ */

function storeState(root) {
  const schema = readJson(path.join(root, SCHEMA_FILE), null)
  const planFile = path.join(root, '.research', 'worklog', 'plan.json')
  const items = listNames(path.join(root, '.research', 'worklog', 'items'), (name) => name.endsWith('.json'))
  const evidence = readText(path.join(root, '.research', 'evidence.jsonl'))
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
  const hasStore = exists(planFile) || items.length > 0
  return {
    schemaVersion: typeof schema?.schemaVersion === 'number' ? schema.schemaVersion : hasStore ? 1 : 0,
    hasSchema: schema !== null,
    plan: exists(planFile),
    items: items.length,
    evidence: evidence.length
  }
}

/**
 * Report what the project currently has. Read-only: the scan decides whether a
 * migration is needed and what it would recover, and never writes.
 */
export function scanProject(root) {
  const state = storeState(root)
  const legacyPlan = exists(path.join(root, LEGACY_PLAN))
  const legacyIndex = exists(path.join(root, LEGACY_INDEX))
  const cards = cardNames(root)
  const evidenceView = exists(path.join(root, LEGACY_EVIDENCE))
  const indexRows = legacyIndex ? readLegacyIndex(root).length : 0
  const evidenceRows = evidenceView ? readLegacyEvidence(root).length : 0
  const stray = ['paper', 'figures', 'reports'].filter((dir) => isDir(path.join(root, dir))).sort()
  const legacy = legacyPlan || legacyIndex || cards.length > 0 || evidenceView
  const needsMigration = legacy || state.schemaVersion < SCHEMA_VERSION
  const risks = []
  if (legacy && state.items > 0) {
    risks.push(
      `the JSON store already holds ${state.items} item(s); a legacy row is imported only when its id is absent, so an existing JSON record wins`
    )
  }
  if (cards.length > 0 && !legacyIndex) {
    risks.push('worklog/ holds cards but no INDEX.md; each card is imported on its own, and one with an invalid id is skipped and reported')
  }
  if (evidenceRows > 0 && state.evidence > 0) {
    risks.push(`.research/evidence.jsonl already holds ${state.evidence} line(s); an overlapping claim+source pair is skipped`)
  }
  for (const name of stray) {
    risks.push(
      `${name}/ stays where it is: docs/${name}/ is the documented location and ${name}/ keeps working, so no file is moved or deleted`
    )
  }
  return {
    schemaVersion: state.schemaVersion,
    migratesTo: SCHEMA_VERSION,
    needsMigration,
    legacy: {
      plan: legacyPlan,
      index: legacyIndex,
      cards: cards.length,
      indexRows,
      evidenceRows,
      evidenceView
    },
    state: { plan: state.plan, items: state.items, evidence: state.evidence },
    strayTopLevel: stray,
    risks
  }
}

function dedupeKey(entry) {
  const claim = String(entry.claim ?? '').trim().toLowerCase()
  const source = String(entry.source ?? '').trim().toLowerCase()
  return `${claim}\u0000${source}`
}

/**
 * Work out every change without writing: what a run would import, what it
 * cannot parse, and what it leaves untouched. `apply` recomputes this, so the
 * dry run the user approved and the run that happens read the same files.
 */
export function planMigration(root) {
  const scan = scanProject(root)
  const skipped = []
  const byId = new Map()
  for (const row of readLegacyIndex(root)) {
    if (validItemId(row.id) === undefined) {
      skipped.push({ file: 'worklog/INDEX.md', reason: `"${row.id}" is not a valid work item id` })
      continue
    }
    byId.set(row.id, { ...row, from: 'worklog/INDEX.md' })
  }
  for (const name of cardNames(root)) {
    const file = `worklog/${name}`
    const card = readLegacyCard(path.join(root, 'worklog', name))
    if (card === undefined) {
      skipped.push({ file, reason: 'the card has no readable content' })
      continue
    }
    if (validItemId(card.id) === undefined) {
      skipped.push({ file, reason: `"${card.id}" is not a valid work item id` })
      continue
    }
    const previous = byId.get(card.id)
    // The card wins the merge and names the source: it carries the body,
    // checklist notes and evidence that the INDEX row never had, so it is the
    // record this item was actually rebuilt from.
    const merged = { ...(previous ?? {}), ...card, from: file, card: file }
    if (merged.title === '') merged.title = previous?.title ?? ''
    byId.set(card.id, merged)
  }
  const existingItems = new Set(
    listNames(path.join(root, '.research', 'worklog', 'items'), (name) => name.endsWith('.json'))
      .map((name) => name.slice(0, -5))
  )
  const existingEvidence = new Set()
  for (const line of readText(path.join(root, '.research', 'evidence.jsonl')).split(/\r?\n/)) {
    if (line.trim() === '') continue
    try {
      existingEvidence.add(dedupeKey(JSON.parse(line)))
    } catch {}
  }
  const items = []
  for (const [id, value] of byId) {
    if (existingItems.has(id)) {
      skipped.push({ file: value.from, reason: `"${id}" already exists in .research/worklog/items/; the JSON record is kept` })
      continue
    }
    if (value.title === '') {
      skipped.push({ file: value.from, reason: `"${id}" has no title` })
      continue
    }
    items.push({
      id,
      title: value.title,
      owner: value.owner ?? '',
      status: ITEM_STATUSES.includes(value.status) ? value.status : 'todo',
      updated: value.updated ?? '',
      next: value.next ?? '',
      blocked: value.blocked ?? '',
      summary: value.summary ?? '',
      checklist: Array.isArray(value.checklist) ? value.checklist : [],
      evidence: Array.isArray(value.evidence) ? value.evidence : [],
      architectures: Array.isArray(value.architectures) ? value.architectures : [],
      body: value.body ?? '',
      source: value.from
    })
  }
  const evidence = []
  for (const row of readLegacyEvidence(root)) {
    if (existingEvidence.has(dedupeKey(row))) continue
    evidence.push({ ...row, from: LEGACY_EVIDENCE })
  }
  const plan = readLegacyPlan(root)
  const storePlan = path.join(root, '.research', 'worklog', 'plan.json')
  const legacyFiles = [
    LEGACY_PLAN,
    LEGACY_INDEX,
    LEGACY_EVIDENCE,
    ...cardNames(root).map((name) => path.join('worklog', name))
  ]
    .filter((rel) => exists(path.join(root, rel)))
    .map((rel) => rel.split(path.sep).join('/'))
  return {
    scan,
    plan,
    items,
    evidence,
    legacyFiles,
    skipped,
    changes: {
      // Only a missing plan.json is a change: an existing store keeps its
      // objective even when the legacy PLAN.md disagrees, so a second apply
      // has nothing left to do and reports that instead of rewriting it.
      planJson: !exists(storePlan) && (plan.objective !== '' || plan.milestone !== '' || plan.milestones.length > 0 || plan.next !== ''),
      items: items.length,
      evidence: evidence.length,
      bodies: items.filter((item) => item.body !== '').length,
      skipped: skipped.length
    }
  }
}

/* ------------------------------------------------------------------ */
/* apply / verify / rollback                                          */
/* ------------------------------------------------------------------ */

function snapshotState(root, dir) {
  // Always create the state directory, even when the store was empty: a
  // missing directory would make rollback unable to tell "nothing to restore"
  // apart from "this backup predates any JSON".
  ensureDir(path.join(dir, 'state'))
  copyInto(path.join(root, '.research', 'worklog', 'plan.json'), path.join(dir, 'state', 'plan.json'))
  for (const name of listNames(path.join(root, '.research', 'worklog', 'items'), (entry) => entry.endsWith('.json'))) {
    copyInto(path.join(root, '.research', 'worklog', 'items', name), path.join(dir, 'state', 'items', name))
  }
  copyInto(path.join(root, '.research', 'evidence.jsonl'), path.join(dir, 'state', 'evidence.jsonl'))
  copyInto(path.join(root, '.research', 'decisions.jsonl'), path.join(dir, 'state', 'decisions.jsonl'))
}

function removeMigratedEvidence(root) {
  const file = path.join(root, '.research', 'evidence.jsonl')
  if (!exists(file)) return 0
  const kept = []
  let removed = 0
  for (const line of readText(file).split(/\r?\n/)) {
    if (line.trim() === '') continue
    let row = null
    try {
      row = JSON.parse(line)
    } catch {}
    if (row !== null && typeof row.migratedFrom === 'string' && row.migratedFrom !== '') {
      removed += 1
      continue
    }
    kept.push(line)
  }
  fs.writeFileSync(file, kept.length === 0 ? '' : `${kept.join('\n')}\n`, 'utf8')
  return removed
}

/**
 * Apply the migration. `confirm` must be true: the caller shows the dry run to
 * the user first, and a migration that rewrites a project ledger is never a
 * silent side effect. Idempotent: a second run finds nothing left to import and
 * reports that instead of duplicating rows.
 */
export function applyMigration(root, input = {}) {
  if (input.confirm !== true) {
    return { error: 'apply needs confirm: true after the user reviewed op=plan and approved the migration' }
  }
  const plan = planMigration(root)
  const worklogDir = path.join(root, '.research', 'worklog')
  const itemsDir = path.join(worklogDir, 'items')
  const planFile = path.join(worklogDir, 'plan.json')
  const nothingToDo = plan.items.length === 0
    && plan.evidence.length === 0
    && !plan.changes.planJson
    && plan.scan.schemaVersion === SCHEMA_VERSION
  if (nothingToDo) {
    return { migrated: false, notes: ['already on the current layout; nothing to import'] }
  }
  const stampName = stamp()
  const backupDir = path.join(worklogDir, 'legacy', stampName)
  // Originals first: the copies exist before any import runs, so a failure
  // halfway through still leaves every legacy file recoverable.
  for (const rel of plan.legacyFiles) copyInto(path.join(root, rel), path.join(backupDir, rel))
  snapshotState(root, backupDir)

  const notes = []
  const now = new Date().toISOString()
  if (plan.changes.planJson && !exists(planFile)) {
    writeJson(planFile, {
      objective: plan.plan.objective,
      milestone: plan.plan.milestone,
      milestones: plan.plan.milestones,
      next: plan.plan.next,
      updated: now.slice(0, 10)
    })
    notes.push('wrote .research/worklog/plan.json from worklog/PLAN.md')
  }
  for (const item of plan.items) {
    writeJson(path.join(itemsDir, `${item.id}.json`), {
      id: item.id,
      title: item.title,
      owner: item.owner,
      status: item.status,
      kind: 'gated',
      created: item.updated === '' ? now : `${item.updated}T00:00:00.000Z`,
      updated: item.updated === '' ? now.slice(0, 10) : item.updated,
      next: item.next,
      blocked: item.blocked,
      reason: '',
      parent: '',
      summary: item.summary === '' ? item.body : item.summary,
      base: '',
      head: '',
      evidence: item.evidence,
      history: [],
      deliverables: [],
      architectures: item.architectures,
      checklist: item.checklist,
      // The card body is kept verbatim: for some projects it is the only prose
      // record of the work, and the JSON item is now its home.
      ...(item.body === '' ? {} : { body: item.body }),
      migratedFrom: item.source
    })
  }
  if (plan.items.length > 0) notes.push(`imported ${plan.items.length} work item(s) from the legacy worklog/`)
  for (const row of plan.evidence) {
    appendJsonlLine(path.join(root, '.research', 'evidence.jsonl'), {
      at: row.at === '' ? now : `${row.at}T00:00:00.000Z`,
      claim: row.claim,
      source: row.source,
      locator: row.locator,
      strength: row.strength,
      by: '',
      migratedFrom: row.from
    })
  }
  if (plan.evidence.length > 0) notes.push(`imported ${plan.evidence.length} evidence row(s) from docs/evidence.md`)
  if (plan.legacyFiles.length > 0) {
    notes.push(
      `copied ${plan.legacyFiles.length} legacy file(s) to .research/worklog/legacy/${stampName}/; the originals stay where they are`
    )
  }
  for (const entry of plan.skipped) notes.push(`skipped ${entry.file}: ${entry.reason}`)

  const backup = path.posix.join('.research/worklog/legacy', stampName)
  writeJson(path.join(root, SCHEMA_FILE), {
    schemaVersion: SCHEMA_VERSION,
    migratedAt: now,
    from: {
      layout: 1,
      legacyFiles: plan.legacyFiles.length,
      items: plan.items.length,
      evidence: plan.evidence.length
    },
    backup
  })
  const report = {
    schemaVersion: SCHEMA_VERSION,
    at: now,
    backup,
    imported: { items: plan.items.length, evidence: plan.evidence.length, plan: plan.changes.planJson },
    skipped: plan.skipped,
    legacyFiles: plan.legacyFiles,
    remaining: scanProject(root).risks
  }
  writeJson(path.join(root, REPORT_FILE), report)
  return { migrated: true, report, notes }
}

/** Compare what the store holds with what the report said the run imported. */
export function verifyMigration(root) {
  const scan = scanProject(root)
  const report = readJson(path.join(root, REPORT_FILE), null)
  const items = []
  for (const name of listNames(path.join(root, '.research', 'worklog', 'items'), (entry) => entry.endsWith('.json'))) {
    const parsed = readJson(path.join(root, '.research', 'worklog', 'items', name), null)
    if (parsed !== null) items.push(parsed)
  }
  const evidence = readText(path.join(root, '.research', 'evidence.jsonl'))
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '').length
  const migrated = items.filter((item) => typeof item.migratedFrom === 'string' && item.migratedFrom !== '')
  const expected = report?.imported ?? { items: 0, evidence: 0 }
  const problems = []
  if (scan.schemaVersion !== SCHEMA_VERSION) {
    problems.push(`.research/schema.json is at ${scan.schemaVersion}, expected ${SCHEMA_VERSION}`)
  }
  if (migrated.length !== expected.items) {
    problems.push(`${migrated.length} imported item(s) in the store, the report says ${expected.items}`)
  }
  if (report !== null && evidence < expected.evidence) {
    problems.push(`${evidence} evidence line(s) in the store, the report says ${expected.evidence} were imported`)
  }
  const strayBodies = migrated.filter((item) => typeof item.body === 'string' && item.body !== '').length
  return {
    ok: problems.length === 0,
    schemaVersion: scan.schemaVersion,
    items: items.length,
    migratedItems: migrated.length,
    bodies: strayBodies,
    evidence,
    expected,
    backup: report?.backup ?? '',
    problems,
    notes: scan.risks
  }
}

/**
 * Restore the state captured in a backup directory. Only `.research` JSON is
 * restored: the legacy files were never moved, so there is nothing to put back
 * at the project root, and this never deletes a file the team created after the
 * migration.
 */
export function rollbackMigration(root, input = {}) {
  if (input.confirm !== true) {
    return { error: 'rollback needs confirm: true; it restores the JSON state captured before the migration' }
  }
  const legacyRoot = path.join(root, '.research', 'worklog', 'legacy')
  const names = listNames(legacyRoot, () => true)
    .filter((name) => isDir(path.join(legacyRoot, name)) && isDir(path.join(legacyRoot, name, 'state')))
  const chosen = typeof input.backup === 'string' && input.backup !== '' ? input.backup : names[names.length - 1]
  if (chosen === undefined || chosen === '') {
    return { error: 'no migration backup found under .research/worklog/legacy/' }
  }
  const stateDir = path.join(legacyRoot, chosen, 'state')
  if (!isDir(stateDir)) {
    return { error: `no captured state in .research/worklog/legacy/${chosen}/state` }
  }
  const report = readJson(path.join(root, REPORT_FILE), null)
  const restored = []
  if (exists(path.join(stateDir, 'plan.json'))) {
    copyInto(path.join(stateDir, 'plan.json'), path.join(root, '.research', 'worklog', 'plan.json'))
    restored.push('plan.json')
  } else if (report?.imported?.plan === true) {
    // The run created plan.json from the legacy PLAN.md and nothing was there
    // before it, so putting the store back means removing that file.
    const planFile = path.join(root, '.research', 'worklog', 'plan.json')
    if (exists(planFile)) {
      fs.rmSync(planFile, { force: true })
      restored.push('removed plan.json')
    }
  }
  // Items the run imported carry migratedFrom and are removed; an item the
  // team wrote before the migration never carries it, so it is left alone.
  // Then the captured items are copied back over whatever is still there.
  const itemsDir = path.join(root, '.research', 'worklog', 'items')
  const snapshotItems = path.join(stateDir, 'items')
  for (const name of listNames(itemsDir, (entry) => entry.endsWith('.json'))) {
    const parsed = readJson(path.join(itemsDir, name), null)
    if (parsed === null || parsed.migratedFrom === undefined) continue
    fs.rmSync(path.join(itemsDir, name), { force: true })
    restored.push(`removed items/${name}`)
  }
  for (const name of listNames(path.join(stateDir, 'items'), (entry) => entry.endsWith('.json'))) {
    copyInto(path.join(stateDir, 'items', name), path.join(itemsDir, name))
    restored.push(`items/${name}`)
  }
  for (const name of ['evidence.jsonl', 'decisions.jsonl']) {
    if (!exists(path.join(stateDir, name))) continue
    copyInto(path.join(stateDir, name), path.join(root, '.research', name))
    restored.push(name)
  }
  if (!exists(path.join(stateDir, 'evidence.jsonl'))) {
    const removed = removeMigratedEvidence(root)
    if (removed > 0) restored.push(`removed ${removed} migrated evidence line(s)`)
  }
  const schemaFile = path.join(root, SCHEMA_FILE)
  if (exists(schemaFile)) fs.unlinkSync(schemaFile)
  const reportFile = path.join(root, REPORT_FILE)
  if (exists(reportFile)) fs.unlinkSync(reportFile)
  return { rolledBack: true, backup: `.research/worklog/legacy/${chosen}`, restored }
}
