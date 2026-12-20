import fs from 'node:fs'
import path from 'node:path'

/**
 * The one run-state and run-ordering contract shared by `buildPanelState`,
 * `research_experiment op=list`, `research_state` and the ledger reminder.
 * Every reader must show the same open runs first: the panel's finished-run
 * toggle and the 40-row history cap may only remove finished history, never an
 * unfinished, queued or approved-not-started run.
 */
export const EXPERIMENT_STATES = Object.freeze([
  'planned',
  'awaiting_approval',
  'approved',
  'running',
  'completed',
  'stopped',
  'failed',
  'rejected'
])

export const OPEN_RUN_STATES = Object.freeze(['planned', 'awaiting_approval', 'approved', 'running'])
export const TERMINAL_RUN_STATES = new Set(['completed', 'stopped', 'failed', 'rejected'])
export const FINISHED_RUN_LIMIT = 40

const OPEN_RUN_RANK = Object.freeze({
  running: 0,
  approved: 1,
  awaiting_approval: 2,
  planned: 3
})

const EXPERIMENT_SETTINGS_PATH = path.join('.research', 'experiment-settings.json')

export function readExperimentSettings(root) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(root, EXPERIMENT_SETTINGS_PATH), 'utf8') || '{}')
    return { approval: parsed.approval === 'auto' ? 'auto' : 'required' }
  } catch {
    return { approval: 'required' }
  }
}

export function writeExperimentSettings(root, settings) {
  const dir = path.join(root, '.research')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(root, EXPERIMENT_SETTINGS_PATH)
  const temp = `${file}.tmp-${process.pid}`
  const approval = settings.approval === 'auto' ? 'auto' : 'required'
  fs.writeFileSync(temp, `${JSON.stringify({ approval }, null, 2)}\n`, 'utf8')
  fs.renameSync(temp, file)
  return { approval }
}

export function deriveRunState(parsed, settings) {
  const raw = typeof parsed?.state === 'string' ? parsed.state.toLowerCase() : ''
  if (EXPERIMENT_STATES.includes(raw)) return raw
  const status = String(parsed?.status ?? '').toLowerCase()
  const approval = typeof parsed?.approval === 'object' && parsed.approval !== null ? parsed.approval.state : ''
  if (/fail|error|crash|异常/.test(status)) return 'failed'
  if (/stop|kill|abort|halt|终止|停止/.test(status)) return 'stopped'
  if (/done|complete|finish|success|完成/.test(status)) return 'completed'
  if (/run|active|in_progress|进行中|运行/.test(status)) return 'running'
  if (approval === 'rejected') return 'rejected'
  if (typeof parsed?.finishedAt === 'string' && !Number.isNaN(Date.parse(parsed.finishedAt))) return 'completed'
  if (approval === 'approved' || approval === 'auto') return 'approved'
  return settings?.approval === 'auto' ? 'planned' : 'awaiting_approval'
}

export function isOpenRunState(state) {
  return OPEN_RUN_STATES.includes(state)
}

function stamp(value) {
  const at = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isNaN(at) ? 0 : at
}

function compareName(a, b) {
  return String(a.name ?? '').localeCompare(String(b.name ?? ''))
}

/**
 * Open runs first, then finished history. Inside the open set a running job
 * leads, followed by the approved-not-started queue (oldest registration
 * first), then runs awaiting user approval and planned candidates. Finished
 * runs keep the panel's newest-start-first order. An unstarted run has no
 * startedAt, which is why the old startedAt-only sort buried the whole queue.
 */
export function compareRuns(a, b) {
  const rankA = OPEN_RUN_RANK[a.state]
  const rankB = OPEN_RUN_RANK[b.state]
  const openA = rankA !== undefined
  const openB = rankB !== undefined
  if (openA !== openB) return openA ? -1 : 1
  if (openA && openB) {
    if (rankA !== rankB) return rankA - rankB
    if (a.state === 'approved') {
      return stamp(a.createdAt) - stamp(b.createdAt) || compareName(a, b)
    }
    if (a.state === 'running') {
      return stamp(b.startedAt) - stamp(a.startedAt) || stamp(b.createdAt) - stamp(a.createdAt) || compareName(a, b)
    }
    return stamp(b.createdAt) - stamp(a.createdAt) || compareName(a, b)
  }
  return (
    stamp(b.startedAt) - stamp(a.startedAt) ||
    stamp(b.finishedAt) - stamp(a.finishedAt) ||
    stamp(b.createdAt) - stamp(a.createdAt) ||
    compareName(a, b)
  )
}

/**
 * Partition a run list for display. All unfinished runs are kept; only finished
 * history is capped. The metadata lets the panel, tools and reminder report
 * the real totals instead of pretending the returned slice is the whole set.
 */
export function selectRuns(runs, finishedLimit = FINISHED_RUN_LIMIT) {
  const sorted = [...runs].sort(compareRuns)
  const open = sorted.filter((entry) => isOpenRunState(entry.state))
  const finished = sorted.filter((entry) => isOpenRunState(entry.state) === false)
  const limit = Number.isInteger(finishedLimit) && finishedLimit >= 0 ? finishedLimit : FINISHED_RUN_LIMIT
  const shownFinished = finished.slice(0, limit)
  return {
    runs: [...open, ...shownFinished],
    open,
    finished,
    shownFinished,
    meta: {
      runsTotal: sorted.length,
      openRunsTotal: open.length,
      finishedRunsTotal: finished.length,
      finishedRunsShown: shownFinished.length
    }
  }
}
