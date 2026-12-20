import { compareRuns, isOpenRunState } from './runs.js'
import { checks, pipelineParams } from './policy.js'
import { readArchitectureCard, sanitizeCardId } from './architecture-store.js'

const text = value => typeof value === 'string' ? value.trim() : ''

// Legacy manifests may use the same keys for unrelated data. Never turn a
// malformed dependency or blocker into permission to launch.
export function hasApproval(run, settings) {
  const approval = run.approval?.state
  return approval === 'approved' || approval === 'auto' || (approval === undefined && settings.approval === 'auto')
}

// Only register/prepare can resolve IDs to new versions. All reads and launch
// checks compare the stored versions without refreshing them.
export function runArchitectures(root, refs = [], bind = false) {
  if (!Array.isArray(refs)) return { error: 'Expected an array of architecture cards.' }
  const architectureRefs = []
  const seen = new Set()
  for (const ref of refs) {
    const id = sanitizeCardId(bind ? ref : ref?.id)
    if (!id || seen.has(id)) return { error: 'Invalid or duplicate architecture card ID.' }
    if (!bind && (id !== ref.id || !Number.isSafeInteger(ref.version) || ref.version < 1)) {
      return { error: 'Invalid frozen architecture reference. Run prepare with explicit architectures.' }
    }
    seen.add(id)
    const card = readArchitectureCard(root, id)
    if (card?.id !== id || !Number.isSafeInteger(card.version) || card.version < 1) {
      return { error: `Missing or invalid architecture card "${id}". Restore it or prepare with valid architectures.` }
    }
    if (card.archived === true) return { error: `Architecture card "${id}" is archived. Restore it or prepare with active architectures.` }
    if (!bind && ref.version !== card.version) {
      return { error: `Architecture card "${id}" was pinned at v${ref.version} and is now v${card.version}. Review it and prepare with explicit architectures.` }
    }
    architectureRefs.push({ id, version: card.version })
  }
  return { architectureRefs }
}

export function pipelineFields(manifest, settings, root) {
  const run = manifest ?? {}
  const fields = {}
  let valid = true
  for (const key of ['resource', 'owner', 'eta', 'blocker', 'candidate', 'stopWarning', 'budgetEvidence']) {
    if (run[key] !== undefined && typeof run[key] !== 'string') valid = false
    fields[key] = text(run[key])
  }
  for (const key of ['stage', 'modelKind', 'budgetSource']) {
    const known = pipelineParams[key].enum.includes(run[key])
    if (!known && run[key] !== undefined) valid = false
    fields[key] = known ? run[key] : key === 'budgetSource' ? 'estimate' : 'other'
  }
  const { priority = 0, dependsOn = [], hardLimitSeconds } = run
  fields.priority = Number.isSafeInteger(priority) ? priority : 0
  if (priority !== fields.priority) valid = false
  fields.dependsOn = []
  if (Array.isArray(dependsOn) && dependsOn.every(name => text(name))) fields.dependsOn = [...new Set(dependsOn)]
  else valid = false
  if (fields.budgetSource !== 'estimate' && !fields.budgetEvidence) valid = false
  const hard = fields.budgetSource !== 'estimate' && fields.budgetEvidence && Number.isSafeInteger(hardLimitSeconds) && hardLimitSeconds > 0
  if (hard) fields.hardLimitSeconds = hardLimitSeconds
  if (hardLimitSeconds !== undefined && !hard) valid = false
  for (const key of checks) fields[key] = run[key] === true
  if (settings) fields.approvalValid = hasApproval(run, settings)
  fields.prepared = valid && !fields.blocker && run.prepared === true && checks.every(key => fields[key])
  if (root && run.architectureRefs !== undefined) {
    const { error } = runArchitectures(root, run.architectureRefs)
    if (error) {
      fields.blocker = error
      fields.prepared = false
    }
  }
  return fields
}

function summarizeResource(resource, runs, completed, target, now) {
  const approved = runs.filter(run => run.state === 'approved')
  approved.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0) || compareRuns(a, b))
  const blocked = []
  const ready = []
  for (const run of approved) {
    const waiting = (run.dependsOn ?? []).filter(name => !completed.has(name))
    let reason = run.blocker || (run.approvalValid === false ? 'missing approval' : '')
    if (!reason && waiting.length) reason = `dependencies: ${waiting.join(', ')}`
    if (!reason && run.prepared !== true) reason = 'not prepared'
    if (reason) blocked.push({ name: run.name, reason, owner: run.owner ?? '', eta: run.eta ?? '' })
    else ready.push(run.name)
  }

  const intervals = []
  let running = 0
  for (const run of runs) {
    const active = run.state === 'running'
    if (active) running++
    const start = Date.parse(run.startedAt)
    const end = active ? now : Date.parse(run.finishedAt)
    if (start <= end && end <= now) intervals.push([start, end])
  }
  // Overlapping records describe one resource, not extra capacity.
  let busyMs = 0
  let lastEnd = null
  for (const [start, end] of intervals.sort((a, b) => a[0] - b[0])) {
    if (lastEnd !== null && end <= lastEnd) continue
    busyMs += end - Math.max(start, lastEnd ?? start)
    lastEnd = end
  }
  const idleMs = running ? 0 : lastEnd === null ? null : now - lastEnd
  const next = ready[0] ?? ''
  return {
    resource, running, approved: approved.length, ready: ready.length, target,
    gap: Math.max(0, target - ready.length), next, dispatch: running ? '' : next, busyMs, idleMs, blocked
  }
}

export function summarizePipeline(runs, policy = {}, now = Date.now()) {
  const target = Number.isInteger(policy.queueDepth) && policy.queueDepth >= 0 ? policy.queueDepth : 2
  const groups = new Map()
  const primary = text(policy.resource)
  if (primary) groups.set(primary, [])
  const completed = new Set()
  const trained = new Set()
  const scored = new Set()
  for (const run of runs) {
    const resource = text(run.resource)
    if (resource) {
      if (!groups.has(resource)) groups.set(resource, [])
      groups.get(resource).push(run)
    }
    if (run.state !== 'completed') continue
    completed.add(run.name)
    const candidate = text(run.candidate)
    if (run.modelKind !== 'single' || !candidate || !text(run.evidence)) continue
    if (run.stage === 'fit') trained.add(candidate)
    if (run.stage === 'score') scored.add(candidate)
  }
  const resources = Array.from(groups, ([resource, group]) => {
    const active = resource === primary || group.some(run => isOpenRunState(run.state))
    const row = summarizeResource(resource, group, completed, active && !policy.error ? target : 0, now)
    return policy.error ? { ...row, next: '', dispatch: '', ready: 0 } : row
  })
  return { resources, trained: trained.size, scored: scored.size }
}
