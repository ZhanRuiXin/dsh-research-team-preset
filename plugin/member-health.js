import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { deriveRunState, isOpenRunState, readExperimentSettings } from './runs.js'
import { ITEM_STATUSES, worklogDirs } from './worklog.js'

const digest = value => createHash('sha256').update(value).digest('hex')
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const nonempty = value => typeof value === 'string' && value.trim() !== ''

function assessmentFile(root, member) {
  if (!nonempty(member.id)) throw new TypeError('Expected a member id')
  return path.join(root, '.research', 'team', 'health', `${digest(member.id)}.json`)
}

function observations(input) {
  if (!isObject(input)) throw new TypeError('Expected an assessment object')
  const result = {}
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || key === 'item') continue
    if (key === 'relation' && ['same', 'related', 'new'].includes(value)) result[key] = value
    else if (['compactions', 'failures', 'violations'].includes(key) && Number.isSafeInteger(value) && value >= 0) result[key] = value
    else if (['phaseEnded', 'contextPressure', 'lostContext', 'independent', 'unsaved'].includes(key) && typeof value === 'boolean') result[key] = value
    else if (['lastOutput', 'handoff'].includes(key) && typeof value === 'string') result[key] = value.trim()
    else throw new TypeError(`Invalid assessment field: ${key}`)
  }
  return result
}

function readAssessment(root, member) {
  try {
    const row = JSON.parse(fs.readFileSync(assessmentFile(root, member), 'utf8'))
    if (row.id !== member.id || row.role !== member.role ||
        !nonempty(row.assessedAt) || !Number.isFinite(Date.parse(row.assessedAt)) ||
        !/^[a-f0-9]{64}$/.test(row.revision)) return { invalid: true }
    return { assessedAt: row.assessedAt, revision: row.revision, report: observations(row.report) }
  } catch (error) {
    return error.code === 'ENOENT' ? {} : { invalid: true }
  }
}

// Unlike the display readers, do not silently skip an unreadable record: it may own live work.
function scan(root, runs) {
  const dir = runs ? path.join(root, 'runs') : worklogDirs(root).items
  const settings = runs && readExperimentSettings(root)
  const rows = []
  let invalid = false
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch (error) {
    return { rows, invalid: error.code !== 'ENOENT' }
  }
  for (const entry of entries) {
    const name = entry.name
    if (runs ? !entry.isDirectory() || name.startsWith('.') : !name.endsWith('.json')) continue
    const file = runs ? path.join(dir, name, 'manifest.json') : path.join(dir, name)
    try {
      const row = JSON.parse(fs.readFileSync(file, 'utf8'))
      if (!isObject(row)) invalid = true
      else if (runs) {
        const state = deriveRunState(row, settings)
        if (isOpenRunState(state)) rows.push({ name, state, manifest: row })
      } else if (!nonempty(row.id) || !ITEM_STATUSES.includes(row.status) || typeof row.owner !== 'string') invalid = true
      else if (['in_progress', 'in_review'].includes(row.status)) rows.push(row)
    } catch (error) {
      if (!runs || error.code !== 'ENOENT') invalid = true
    }
  }
  return { rows, invalid }
}

function obligations(member, items, runs) {
  const active = items.rows.filter(row => nonempty(row.owner) && [member.role, member.name].includes(row.owner.trim()))
  const open = runs?.rows ?? []
  const runningRuns = open.filter(run => run.state === 'running').length
  // Worklog updates have day precision. Hash the full open records, not just their dates or counts.
  const ordered = rows => rows.map(row => JSON.stringify(row)).sort()
  const revision = digest(JSON.stringify([ordered(active), ordered(open)]))
  return { active, runningRuns, queuedRuns: open.length - runningRuns, revision, invalid: items.invalid || runs?.invalid }
}

function assess(member, work, saved, input) {
  const { active, runningRuns, queuedRuns, revision } = work
  const report = { ...saved.report, ...observations(input) }
  const stale = report.handoff && input.handoff === undefined && saved.revision !== revision
  if (stale) delete report.handoff
  const hold = [], reset = [], review = []
  if (member.status === 'running') hold.push('running')
  if (report.unsaved) hold.push('unsaved')
  if (saved.invalid || work.invalid) hold.push('invalid_record')
  if (runningRuns) hold.push('running_runs')
  if (!report.handoff) {
    const item = input.item
    const covered = active.length === 1 && isDeepStrictEqual(active[0], item) &&
      nonempty(item.next) && Array.isArray(item.evidence) && item.evidence.some(nonempty)
    const outstanding = active.length > 0 && !covered
    if (outstanding) hold.push('active_items')
    if (queuedRuns) hold.push('queued_runs')
    if (stale && (queuedRuns || outstanding)) hold.push('stale_handoff')
  }
  if (report.lostContext) reset.push('lost_context')
  if (report.failures >= 2) reset.push('repeated_failures')
  if (report.violations >= 2) reset.push('repeated_violations')
  if (report.independent && ['reviewer', 'advisor'].includes(member.role)) reset.push('independent_review')
  if (report.phaseEnded && report.relation === 'new') {
    if (['data', 'runner'].includes(member.role)) review.push('new_phase', 'continuity')
    else reset.push('new_phase')
  }
  if (report.contextPressure) review.push('context_pressure')
  if (report.compactions >= 2) review.push('repeated_compactions')
  const level = hold.length ? 'hold' : reset.length ? 'reset' : review.length ? 'review' : 'keep'
  if (saved.assessedAt) report.assessedAt = saved.assessedAt
  return { level, reasons: [...hold, ...reset, ...review], ...report, activeItems: active.length, runningRuns, queuedRuns }
}

/** Share scans only within one list or panel refresh. Never reuse for a later reset. */
export function createHealthReader(root) {
  let items, runs
  return (member, input = {}) => {
    items ??= scan(root, false)
    if (member.role === 'runner') runs ??= scan(root, true)
    const work = obligations(member, items, member.role === 'runner' ? runs : undefined)
    return assess(member, work, readAssessment(root, member), input)
  }
}

export function memberHealth(root, member, input = {}) {
  return createHealthReader(root)(member, input)
}

export function recordAssessment(root, member, input) {
  const file = assessmentFile(root, member)
  const report = observations(input)
  const work = obligations(member, scan(root, false), member.role === 'runner' ? scan(root, true) : undefined)
  const row = { id: member.id, role: member.role, assessedAt: new Date().toISOString(), revision: work.revision, report }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  const temp = `${file}.${randomUUID()}.tmp`
  try {
    fs.writeFileSync(temp, `${JSON.stringify(row)}\n`, { flag: 'wx', mode: 0o600 })
    fs.renameSync(temp, file)
  } finally {
    fs.rmSync(temp, { force: true })
  }
  return assess(member, work, row, {})
}
