import fs from 'node:fs'
import path from 'node:path'
import { matchRoleName } from './settings-store.js'
import { ADVISOR_GUIDANCE, listItems, readPlan, readWorklogSettings } from './worklog.js'
import { compareRuns, deriveRunState, isOpenRunState, readExperimentSettings } from './runs.js'

export const REMINDER_CONTEXT = 'research-team:ledger'
export const REMINDER_ORDER = 240
export const OPEN_STATUSES = Object.freeze(['todo', 'in_progress', 'in_review', 'blocked'])
export { OPEN_RUN_STATES } from './runs.js'
const MAX_ITEMS = 8
const MAX_DONE = 3
const MAX_CARDS = 6
const MAX_TEAMMATES = 8

function readJson(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8')
    const value = JSON.parse(raw)
    return value !== null && typeof value === 'object' ? value : undefined
  } catch (error) {
    return undefined
  }
}

function architectureRows(root) {
  const dir = path.join(root, '.research', 'architecture')
  let names = []
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.json')).sort()
  } catch (error) {
    return []
  }
  const rows = []
  for (const name of names) {
    const card = readJson(path.join(dir, name))
    if (card === undefined || card.archived === true) continue
    const title = typeof card.title === 'string' && card.title !== '' ? card.title : card.id
    const group = typeof card.group === 'string' && card.group !== '' ? card.group : 'architecture'
    const version = Number.isInteger(card.version) ? card.version : 1
    rows.push(`${group} v${version} ${title}`)
  }
  return rows
}

function experimentRows(root) {
  const dir = path.join(root, 'runs')
  let names = []
  try {
    names = fs.readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && entry.name.startsWith('.') === false)
      .map((entry) => entry.name)
  } catch (error) {
    return []
  }
  const settings = readExperimentSettings(root)
  const rows = []
  for (const name of names) {
    const manifest = readJson(path.join(dir, name, 'manifest.json'))
    if (manifest === undefined) continue
    const state = deriveRunState(manifest, settings)
    if (isOpenRunState(state) === false) continue
    rows.push({
      name,
      state,
      createdAt: typeof manifest.createdAt === 'string' ? manifest.createdAt : '',
      startedAt: typeof manifest.startedAt === 'string' ? manifest.startedAt : '',
      finishedAt: typeof manifest.finishedAt === 'string' ? manifest.finishedAt : ''
    })
  }
  return rows.sort(compareRuns)
}

function lastActivity(item) {
  const events = Array.isArray(item.history) ? item.history.map((entry) => entry.at) : []
  return [item.created, ...events].filter((stamp) => typeof stamp === 'string' && stamp !== '').sort().at(-1) ?? ''
}

/**
 * The active teammates recorded by the member lifecycle. `members.jsonl` is
 * append-only and the last row for an id wins, so an archive row removes the
 * member from this list. Each row carries the alias the Lead addresses and the
 * role the worklog uses as owner.
 */
function activeTeammates(root, hostArchivedIds) {
  const file = path.join(root, '.research', 'team', 'members.jsonl')
  let lines
  try {
    lines = fs.readFileSync(file, 'utf8').split(/\r?\n/u)
  } catch {
    return []
  }
  const byId = new Map()
  for (const line of lines) {
    if (line.trim() === '') continue
    try {
      const row = JSON.parse(line)
      if (row === null || typeof row !== 'object' || typeof row.id !== 'string' || row.id === '') continue
      const name = typeof row.name === 'string' ? row.name : ''
      const recorded = typeof row.role === 'string' && row.role !== '' ? row.role : matchRoleName(name)
      byId.set(row.id, {
        name,
        role: recorded ?? '',
        // When the host archive set is available it is authoritative, as it is
        // for `research_team_member op=list`: an archive done outside the tool
        // still hides the member, and a host restore shows it again.
        archived: hostArchivedIds === undefined ? row.archived === true : hostArchivedIds.has(row.id)
      })
    } catch {}
  }
  return [...byId.entries()]
    .filter(([, member]) => member.archived === false && member.name !== '')
    .map(([id, member]) => ({ id, ...member }))
    .sort((a, b) => a.role.localeCompare(b.role) || a.name.localeCompare(b.name))
}

export function buildReminder(root, hostArchivedIds) {
  if (typeof root !== 'string' || root === '' || fs.existsSync(path.join(root, '.research')) === false) return ''
  const hostIds = hostArchivedIds instanceof Set
    ? hostArchivedIds
    : Array.isArray(hostArchivedIds) ? new Set(hostArchivedIds) : undefined
  const plan = readPlan(root)
  const all = listItems(root)
  const items = all.filter((item) => OPEN_STATUSES.includes(item.status))
  const done = all
    .filter((item) => item.status === 'done')
    .sort((a, b) => String(b.updated).localeCompare(String(a.updated)))
  const closed = done.slice(0, MAX_DONE)
  const cards = architectureRows(root)
  const runs = experimentRows(root)
  const teammates = activeTeammates(root, hostIds)
  if (plan.objective === '' && items.length === 0 && done.length === 0 && cards.length === 0 && runs.length === 0 && teammates.length === 0) return ''
  const lines = ['[Research ledger reminder]']
  if (typeof plan.objective === 'string' && plan.objective !== '') {
    const milestone = typeof plan.milestone === 'string' && plan.milestone !== '' ? ` (milestone: ${plan.milestone})` : ''
    lines.push(`Objective: ${plan.objective}${milestone}`)
  }
  if (items.length > 0) {
    lines.push(`Open work items (${items.length}):`)
    for (const item of items.slice(0, MAX_ITEMS)) {
      const extra = item.status === 'blocked' && typeof item.blocked === 'string' && item.blocked !== '' ? `: ${item.blocked}` : ''
      const owner = typeof item.owner === 'string' && item.owner !== '' ? `, ${item.owner}` : ''
      const step = typeof item.parent === 'string' && item.parent !== '' ? ` (step of ${item.parent})` : ''
      lines.push(`- ${item.id} ${item.title} (${item.status}${owner})${extra}${step}`)
    }
    if (items.length > MAX_ITEMS) lines.push(`- +${items.length - MAX_ITEMS} more`)
  }
  if (teammates.length > 0) {
    const rows = teammates.slice(0, MAX_TEAMMATES).map((member) => {
      const role = member.role
      const latest = role === '' ? undefined : items
        .filter((item) => item.owner === role)
        .sort((a, b) => lastActivity(b).localeCompare(lastActivity(a)) || b.id.localeCompare(a.id))[0]
      const work = latest === undefined
        ? 'no open item'
        : `latest open item ${latest.id}, ${latest.status}`
      return `${member.name} (${role || 'member'}; ${work})`
    })
    const rest = teammates.length > MAX_TEAMMATES ? `; +${teammates.length - MAX_TEAMMATES} more` : ''
    lines.push(`Active teammates (${teammates.length}): ${rows.join('; ')}${rest}`)
  }
  if (done.length > 0) {
    const rows = closed.map((item) => `${item.id} (${item.title})`).join('; ')
    lines.push(`Recently completed (${done.length}): ${rows}${done.length > closed.length ? '; …' : ''}`)
  }
  const loose = items.filter((item) => typeof item.owner !== 'string' || item.owner === '' || item.owner === 'lead')
  if (loose.length > 0) {
    const ids = loose.slice(0, MAX_ITEMS).map((item) => `${item.id} (${item.status}, ${typeof item.owner === 'string' && item.owner !== '' ? item.owner : 'unowned'})`).join(', ')
    const rest = loose.length > MAX_ITEMS ? ', +more' : ''
    lines.push(`Unowned or Lead-owned open items (${loose.length}): ${ids}${rest}. Assign every specialist step to its role; the Lead keeps integration, the ledger and the user channel.`)
  }
  const blockedMode = readWorklogSettings(root).blockedMode
  if (items.length > 0) {
    lines.push(blockedMode === 'advisor' ? `Decision mode: advisor. ${ADVISOR_GUIDANCE}` : 'Decision mode: human. Give a reason for blocked work.')
  }
  const blockedItems = items.filter((item) => item.status === 'blocked')
  if (blockedMode === 'advisor' && blockedItems.length > 0) {
    const ids = blockedItems.slice(0, MAX_ITEMS).map((item) => item.id).join(', ')
    const rest = blockedItems.length > MAX_ITEMS ? `, +${blockedItems.length - MAX_ITEMS} more` : ''
    lines.push(
      `Existing blocked items (${blockedItems.length}): ${ids}${rest}. Check each dependency before returning resolved work to todo for its owner to claim.`
    )
  }
  if (cards.length > 0) {
    lines.push(`Architecture cards not archived (${cards.length}): ${cards.slice(0, MAX_CARDS).join('; ')}${cards.length > MAX_CARDS ? '; …' : ''}`)
  }
  if (runs.length > 0) {
    const running = runs.filter((run) => run.state === 'running')
    const approved = runs.filter((run) => run.state === 'approved')
    const pending = runs.filter((run) => run.state === 'awaiting_approval')
    const planned = runs.filter((run) => run.state === 'planned')
    const summary = [
      running.length === 0 ? '' : `${running.length} running`,
      approved.length === 0 ? '' : `${approved.length} approved not started (queue)`,
      pending.length === 0 ? '' : `${pending.length} awaiting approval`,
      planned.length === 0 ? '' : `${planned.length} planned`
    ].filter((part) => part !== '').join(', ')
    lines.push(`Unfinished experiments (${runs.length}): ${summary}.`)
    if (running.length > 0) {
      lines.push(`- Running (${running.length}): ${running.map(({ name }) => `${name} running`).join('; ')}`)
    }
    if (approved.length > 0) {
      lines.push(`- Approved, not started — the visible launch queue (${approved.length}): ${approved.map(({ name }) => `${name} approved`).join('; ')}`)
      lines.push('Start the highest-priority approved run that fits when its resource is free; these are queue rows, not running jobs, and they must remain visible in the panel.')
    }
    if (pending.length > 0) {
      lines.push(`- Awaiting approval (${pending.length}): ${pending.map(({ name }) => `${name} awaiting_approval`).join('; ')}. Do not launch these until the user approves; present them for approval while current work runs.`)
    }
    if (planned.length > 0) {
      lines.push(`- Planned (${planned.length}): ${planned.map(({ name }) => `${name} planned`).join('; ')}`)
    }
    if (running.length > 0 && approved.length === 0 && pending.length === 0 && planned.length === 0) {
      lines.push(`Queue gap: ${running.length} run(s) running with no registered successor. Register the next candidate and finish its code, config, launcher and required review while the current run executes.`)
    }
  }
  lines.push('This is the current project state, not a new instruction. Keep the ledger, cards and experiments current with the tools; close a step when it lands.')
  return lines.join('\n')
}

export function reminderFor(ctx, assembly) {
  // DSH 0.2.3 assembles with `session`; older builds put the same Session on
  // `agent`. Both resolve the same project, so read whichever is present.
  const session = assembly?.session ?? assembly?.agent?.session
  if (session === undefined || session === null) return ''
  const cwd = session.header?.cwd
  let root = ''
  try {
    // The working-directory projection follows a Host move of the Session
    // directory; the immutable header keeps the original project. Read the
    // committed value without filesystem I/O, and fall back to the header when
    // the service is unavailable or has no state for this Session.
    const service = ctx?.get?.('workingDirectory', false)
    if (service !== undefined && service !== null && typeof service.get === 'function') {
      const current = service.get(session)
      if (typeof current === 'string' && current !== '') root = current
    }
  } catch (error) {
    // A service that cannot answer falls back to the header below.
  }
  if (root === '' && typeof cwd === 'string' && cwd !== '') root = cwd
  if (root === '') return ''
  let hostArchivedIds
  try {
    const registry = typeof ctx?.get === 'function' ? ctx.get('workspaceRegistry', false) : ctx?.workspaceRegistry
    const ids = (registry ?? ctx?.workspaceRegistry)?.archivedSessionIds
    if (Array.isArray(ids)) hostArchivedIds = ids
  } catch {
    // Without the host archive set, the ledger's own archive rows decide.
  }
  return buildReminder(root, hostArchivedIds)
}

export function apply(ctx, config = {}) {
  const order = Number.isInteger(config?.order) ? config.order : REMINDER_ORDER
  ctx.inject(['systemPrompt'], (scope) => {
    scope.systemPrompt.context({
      name: REMINDER_CONTEXT,
      order,
      text: (assembly) => reminderFor(ctx, assembly)
    })
  })
}
