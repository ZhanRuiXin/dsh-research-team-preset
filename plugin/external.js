/**
 * External collaborators: a helper whose session lives in another agent CLI.
 *
 * A teammate from `spawn_teammate_with_model` is a DSH child Agent: the host
 * owns its session, its model route and its tool view. Nothing like that can
 * be done for a process in another runtime, so this module does not try to
 * register an external CLI as a subagent provider. It drives the CLI over the
 * Agent Client Protocol instead, and keeps one ledger entry per collaborator
 * under `.research/external/<id>/`.
 *
 * One turn is one process: spawn, `initialize`, `session/resume` (or
 * `session/new`), one `session/prompt`, then exit. The CLI owns the
 * conversation; the ledger only stores the session id the CLI handed back, so
 * a turn can be continued after this DSH process restarted.
 *
 * Permission requests are answered by this module, not by a human. `auto`
 * allows everything, `read-only` allows reads and refuses writes, executes and
 * deletions. An unanswered request hangs the CLI for good, so every request
 * gets an answer and every answer is recorded in the transcript.
 *
 * The tools are deliberately separate from the team roster: an external
 * collaborator is not a session child, so `list_agents` cannot see it and
 * `send_message` cannot reach it. The panel still shows it next to the team,
 * which is a display concern and lives in the main module.
 */

import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const name = 'research-external'

export const inject = ['tools', 'workspaceRegistry']

/** Agent Client Protocol version this module speaks. */
const PROTOCOL_VERSION = 1

/** Where a project keeps its external collaborators. */
const EXTERNAL_DIR = path.join('.research', 'external')

/** A turn that produces no protocol traffic for this long is abandoned. */
const DEFAULT_TIMEOUT_MS = 20 * 60 * 1000

/** How long a cancelled turn may keep running before the process is killed. */
const CANCEL_GRACE_MS = 2000

/** How many transcript lines `research_external_read` returns by default. */
const MAX_TAIL = 60

/** Tool kinds a `read-only` collaborator may still perform. */
const READ_ONLY_KINDS = new Set(['read', 'search', 'fetch', 'think'])

/**
 * codex-acp reads per-session startup overrides from `_meta.codex.config`, a
 * flat map of Codex config keys to strings. Probed against codex-acp 1.13.0:
 * `sandbox_mode: workspace-write` removed the permission prompt for a write
 * inside the workspace, `read-only` put it back, and an unknown key was
 * ignored instead of failing the session. This is how a collaborator's
 * permission level reaches Codex, whose own config.toml would otherwise
 * decide for every session on the machine.
 */
const CODEX_SANDBOX = Object.freeze({
  'read-only': 'read-only',
  auto: 'workspace-write',
  'danger-full-access': 'danger-full-access'
})

/**
 * The `_meta` a session needs so its sandbox matches the requested permission.
 * Only codex-acp documents this channel; the other engines are steered through
 * their permission answers instead.
 * @param {string} engine
 * @param {string} policy
 */
export function sessionMeta(engine, policy) {
  if (engine !== 'codex') return undefined
  const sandbox = CODEX_SANDBOX[policy] ?? CODEX_SANDBOX.auto
  return { codex: { config: { sandbox_mode: sandbox } } }
}

/**
 * The ACP mode that stands in for a permission level.
 *
 * `agy` has no sandbox override, but it does have modes, and `plan` is the one
 * level that is enforced rather than merely suggested: probed on 1.5.28, a
 * write in plan mode is never executed, the CLI records a plan in its own
 * brain directory instead. `auto` answers "proceed" to everything, which is
 * what the permission already means. Codex and Claude have their own channels,
 * so they get nothing here.
 * @param {string} engine
 * @param {string} policy
 */
export function sessionMode(engine, policy) {
  if (engine !== 'agy') return undefined
  if (policy === 'read-only') return 'plan'
  return 'auto'
}

/**
 * Turns running in this process, keyed `${root}::${id}`. A turn outlives the
 * tool call that started it only when `wait: false` was requested; either way
 * the entry is how `research_external_stop` reaches the process.
 */
const active = new Map()

/** Engines this module knows how to launch, in the order we document them. */
const ENGINES = Object.freeze(['codex', 'agy', 'claude'])

/** Human labels for the engine picker on the settings page. */
const ENGINE_LABELS = Object.freeze({ codex: 'Codex', agy: 'Antigravity', claude: 'Claude Code' })

/** How long a discovered model table is reused before the CLI is asked again. */
const CATALOG_TTL_MS = 10 * 60 * 1000

/**
 * Executable discovery, cached per engine. A cache hit is re-checked against
 * the filesystem so an uninstalled CLI is discovered again instead of
 * failing until DSH restarts.
 */
const launches = new Map()

/** Model tables discovered from a CLI, keyed by engine. */
const catalogs = new Map()

/** The node that runs a JS entry: the host binary under Electron. */
function nodeRuntime() {
  return {
    command: process.execPath,
    env: process.versions.electron === undefined ? {} : { ELECTRON_RUN_AS_NODE: '1' }
  }
}

/** Directories `npx` unpacks packages into, newest first. */
function npxRoots() {
  const roots = []
  if (typeof process.env.LOCALAPPDATA === 'string' && process.env.LOCALAPPDATA !== '') {
    roots.push(path.join(process.env.LOCALAPPDATA, 'npm-cache', '_npx'))
  }
  if (typeof process.env.npm_config_cache === 'string' && process.env.npm_config_cache !== '') {
    roots.push(path.join(process.env.npm_config_cache, '_npx'))
  }
  roots.push(path.join(os.homedir(), '.npm', '_npx'))
  return roots
}

/**
 * Find the entry file of a package that only exists in the `npx` cache.
 * @param {string} packageName
 * @returns {string | undefined}
 */
function findInNpxCache(packageName) {
  let best
  for (const root of npxRoots()) {
    let names
    try { names = fs.readdirSync(root) } catch { continue }
    for (const name of names) {
      const dir = path.join(root, name, 'node_modules', ...packageName.split('/'))
      let manifest
      try { manifest = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')) } catch { continue }
      const bin = typeof manifest?.bin === 'string'
        ? manifest.bin
        : typeof manifest?.bin === 'object' && manifest.bin !== null
          ? Object.values(manifest.bin)[0]
          : undefined
      if (typeof bin !== 'string' || bin === '') continue
      const file = path.join(dir, bin)
      try {
        const stat = fs.statSync(file)
        if (stat.isFile() === false) continue
        if (best === undefined || stat.mtimeMs > best.mtimeMs) best = { file, mtimeMs: stat.mtimeMs }
      } catch { /* a package without a readable bin is not a candidate */ }
    }
  }
  return best?.file
}

/** A configured override that still points at a real file. */
function configuredFile(variable) {
  const value = process.env[variable]
  return typeof value === 'string' && value !== '' && fs.existsSync(value) ? value : undefined
}

/**
 * Launch recipe for `codex-acp`, an ACP adapter published on npm. It is
 * normally present only in the `npx` cache, so a bare `codex-acp` name is not
 * enough: the adapter is a JS entry and runs on node.
 * @returns {{ command: string, args: string[], env: object, source: string }}
 */
function discoverCodex() {
  const runtime = nodeRuntime()
  const picked = configuredFile('DSH_CODEX_ACP') ?? findInNpxCache('codex-acp')
  if (picked === undefined) {
    throw new Error(
      'codex-acp was not found. Install it with "npm i -g codex-acp", run it once with npx so it lands in the npx cache, or set DSH_CODEX_ACP to codex-acp.js.'
    )
  }
  return { ...runtime, args: [picked], source: picked }
}

/**
 * Launch recipe for the Antigravity CLI, which speaks ACP under `agy acp`.
 * @returns {{ command: string, args: string[], env: object, source: string }}
 */
function discoverAgy() {
  const configured = configuredFile('DSH_AGY_CLI')
  if (configured !== undefined) return { command: configured, args: ['acp'], env: {}, source: configured }
  if (typeof process.env.LOCALAPPDATA === 'string' && process.env.LOCALAPPDATA !== '') {
    const local = path.join(process.env.LOCALAPPDATA, 'agy', 'bin', 'agy.exe')
    if (fs.existsSync(local)) return { command: local, args: ['acp'], env: {}, source: local }
  }
  throw new Error(
    'agy was not found. Install the Antigravity CLI, or set DSH_AGY_CLI to agy.exe.'
  )
}

/**
 * Launch recipe for a Claude Code ACP adapter. Two community adapters exist
 * and both may sit in the `npx` cache; whichever is newer wins.
 * @returns {{ command: string, args: string[], env: object, source: string }}
 */
function discoverClaude() {
  const runtime = nodeRuntime()
  const picked = configuredFile('DSH_CLAUDE_ACP')
    ?? findInNpxCache('@zed-industries/claude-code-acp')
    ?? findInNpxCache('@agentclientprotocol/claude-agent-acp')
  if (picked === undefined) {
    throw new Error(
      'No Claude Code ACP adapter was found. Run one once with npx so it lands in the npx cache, or set DSH_CLAUDE_ACP to its entry file.'
    )
  }
  return { ...runtime, args: [picked], source: picked }
}

const DISCOVERY = Object.freeze({ codex: discoverCodex, agy: discoverAgy, claude: discoverClaude })

/**
 * Resolve an engine once per process and keep the answer while it stays valid.
 * @param {string} engine
 * @returns {{ command: string, args: string[], env: object, source: string }}
 */
function launchFor(engine) {
  const discover = DISCOVERY[engine]
  if (discover === undefined) throw new Error(`unknown engine "${engine}"; use one of ${ENGINES.join(', ')}`)
  const cached = launches.get(engine)
  if (cached !== undefined && (cached.command !== process.execPath || fs.existsSync(cached.source))) return cached
  const launch = discover()
  launches.set(engine, { ...launch, engine })
  return launch
}

/** The project root a tool call belongs to. */
async function projectRootOf(ctx, exec) {
  const cwd = exec?.agent?.session?.header?.cwd
  if (typeof cwd !== 'string' || cwd === '') return undefined
  try {
    const workspace = await ctx.workspaceRegistry?.resolveByPath?.(cwd)
    if (typeof workspace?.path === 'string' && workspace.path !== '') return workspace.path
  } catch { /* an unresolved workspace still has a usable cwd */ }
  return cwd
}

function externalDir(root) {
  return path.join(root, EXTERNAL_DIR)
}

/** Ids of every collaborator ledger under a project, in creation order. */
function sessionIds(root) {
  let names
  try { names = fs.readdirSync(externalDir(root)) } catch { return [] }
  return names.filter((entry) => /^ext-\d{2,}$/.test(entry)).sort()
}

/** The next free `ext-NN` id for a project. */
function nextSessionId(root) {
  let highest = 0
  for (const id of sessionIds(root)) highest = Math.max(highest, Number(id.slice(4)))
  return `ext-${String(highest + 1).padStart(2, '0')}`
}

/**
 * Read one ledger entry.
 * @param {string} root
 * @param {string} id
 */
function readSession(root, id) {
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(externalDir(root), id, 'session.json'), 'utf8'))
    return parsed !== null && typeof parsed === 'object' ? parsed : undefined
  } catch {
    return undefined
  }
}

/** Replace a ledger entry atomically. */
function writeSession(root, id, next) {
  const dir = path.join(externalDir(root), id)
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, 'session.json')
  const temporary = `${file}.${process.pid}.tmp`
  fs.writeFileSync(temporary, `${JSON.stringify(next, null, 2)}\n`, 'utf8')
  fs.renameSync(temporary, file)
}

function transcriptFile(root, id, turn) {
  return path.join(externalDir(root), id, `${String(turn).padStart(4, '0')}.jsonl`)
}

/**
 * Every collaborator in a project, as the panel and the tools want them.
 * `running` is process-local: a turn started by an earlier DSH process is not
 * running any more, whatever the ledger says.
 * @param {string} root
 */
export function listExternalCollaborators(root) {
  if (typeof root !== 'string' || root === '') return []
  const rows = []
  for (const id of sessionIds(root)) {
    const session = readSession(root, id)
    if (session === undefined) continue
    rows.push({ ...session, id, running: active.has(`${root}::${id}`) })
  }
  return rows
}

/** One collaborator, or undefined. */
export function readExternalCollaborator(root, id) {
  return listExternalCollaborators(root).find((row) => row.id === id)
}

/** Rows of a `select` config option, normalized. */
function configOption(value) {
  if (value === null || typeof value !== 'object') return undefined
  const options = Array.isArray(value.options) ? value.options : []
  return {
    id: String(value.id ?? ''),
    name: typeof value.name === 'string' && value.name !== '' ? value.name : String(value.id ?? ''),
    current: typeof value.currentValue === 'string' ? value.currentValue : '',
    options: options.map((option) => ({
      value: String(option?.value ?? ''),
      name: typeof option?.name === 'string' && option.name !== '' ? option.name : String(option?.value ?? ''),
      description: typeof option?.description === 'string' ? option.description : ''
    }))
  }
}

/**
 * Turn one `session/new` reply into the engine's model table.
 *
 * The three engines advertise this differently: ACP's own `models` block
 * (`availableModels` + `currentModelId`) is what codex's sibling adapters use,
 * while codex-acp and agy put a `select` option named `model` inside
 * `configOptions`. Both are read, and `models` wins when both exist because its
 * ids are the ones the CLI actually runs (`agy` advertises a bare
 * `gemini-4-hydrogen` in `configOptions` and the four graded ids in `models`).
 *
 * @param {string} engine
 * @param {object} result the `session/new` result
 */
function engineCatalog(engine, result) {
  const models = []
  const available = result?.models?.availableModels
  if (Array.isArray(available)) {
    for (const model of available) {
      const value = String(model?.modelId ?? model?.value ?? '')
      if (value === '') continue
      models.push({
        value,
        name: typeof model?.name === 'string' && model.name !== '' ? model.name : value,
        description: typeof model?.description === 'string' ? model.description : ''
      })
    }
  }
  const entries = Array.isArray(result?.configOptions) ? result.configOptions : []
  const modelOption = configOption(entries.find((entry) => String(entry?.id ?? '') === 'model' || String(entry?.category ?? '') === 'model'))
  if (models.length === 0 && modelOption !== undefined) {
    for (const option of modelOption.options) if (option.value !== '') models.push(option)
  }
  const effortEntry = entries.find((entry) => String(entry?.id ?? '') !== 'model' && String(entry?.category ?? '') !== 'model' && (
    /effort|thought|reasoning/i.test(String(entry?.id ?? '')) || /effort|thought|reasoning/i.test(String(entry?.category ?? ''))
  ))
  const effort = configOption(effortEntry)
  const modes = Array.isArray(result?.modes?.availableModes)
    ? result.modes.availableModes.map((mode) => ({
        value: String(mode?.id ?? ''),
        name: typeof mode?.name === 'string' && mode.name !== '' ? mode.name : String(mode?.id ?? ''),
        description: typeof mode?.description === 'string' ? mode.description : ''
      }))
    : undefined
  const currentModel = typeof result?.models?.currentModelId === 'string' && result.models.currentModelId !== ''
    ? result.models.currentModelId
    : modelOption?.current ?? ''
  return {
    engine,
    label: ENGINE_LABELS[engine] ?? engine,
    models,
    effort: effort === undefined || effort.options.length === 0
      ? undefined
      : { id: effort.id, name: effort.name, current: effort.current, options: effort.options },
    modes: modes === undefined || modes.length === 0 ? undefined : modes,
    currentModel
  }
}

/**
 * Ask one CLI which models it offers.
 *
 * This starts the adapter, runs `initialize` and `session/new`, reads the
 * reply and closes the session again. Nothing is asked of the user's account
 * beyond what the CLI does on its own: no prompt is sent and no turn runs.
 *
 * A missing binary, a logged-out CLI or a protocol refusal all answer
 * `available: false` with the reason, because the settings page has to render
 * a reason rather than an empty picker.
 *
 * @param {string} engine
 * @param {{ refresh?: boolean, timeoutMs?: number }} [options]
 */
export async function readEngineCatalog(engine, options = {}) {
  if (ENGINES.includes(engine) !== true) {
    return { engine, label: engine, available: false, models: [], error: `unknown engine "${engine}"; use one of ${ENGINES.join(', ')}` }
  }
  const cached = catalogs.get(engine)
  if (options.refresh !== true && cached !== undefined && Date.now() - cached.at <= CATALOG_TTL_MS) {
    return { ...cached.value, cached: true }
  }

  let launch
  try {
    launch = launchFor(engine)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const value = { engine, label: ENGINE_LABELS[engine] ?? engine, available: false, models: [], error: message }
    catalogs.set(engine, { at: Date.now(), value })
    return value
  }

  const timeoutMs = typeof options.timeoutMs === 'number' && options.timeoutMs > 0 ? options.timeoutMs : 60000
  const child = spawn(launch.command, launch.args, {
    cwd: process.cwd(),
    env: { ...process.env, ...launch.env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  })
  const pending = new Map()
  let buffer = ''
  let nextId = 1
  let stderr = ''
  const send = (message) => { try { child.stdin.write(`${JSON.stringify(message)}\n`) } catch { /* the exit path reports it */ } }
  const call = (method, params) => new Promise((resolve) => {
    const id = nextId++
    const timer = setTimeout(() => { pending.delete(id); resolve({ timeout: true }) }, timeoutMs)
    pending.set(id, (message) => { clearTimeout(timer); resolve(message) })
    send({ jsonrpc: '2.0', id, method, params })
  })

  child.stdout?.setEncoding?.('utf8')
  child.stdout?.on('data', (chunk) => {
    buffer += chunk
    let index
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index).trim()
      buffer = buffer.slice(index + 1)
      if (line === '') continue
      let message
      try { message = JSON.parse(line) } catch { continue }
      if (message?.id === undefined) continue
      const settle = pending.get(message.id)
      if (settle === undefined) continue
      pending.delete(message.id)
      settle(message)
    }
  })
  child.stderr?.setEncoding?.('utf8')
  child.stderr?.on('data', (chunk) => {
    stderr = `${stderr}${chunk}`
    if (stderr.length > 2000) stderr = stderr.slice(-2000)
  })

  const done = new Promise((resolve) => {
    child.on('error', (error) => resolve({ error }))
    child.on('close', (code) => resolve({ code }))
  })

  try {
    const initialized = await call('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }
    })
    if (initialized.timeout === true) throw new Error(`initialize timed out after ${timeoutMs}ms`)
    if (initialized.error !== undefined) throw new Error(`initialize failed: ${initialized.error?.message ?? 'unknown error'}`)
    const created = await call('session/new', { cwd: process.cwd(), mcpServers: [] })
    if (created.timeout === true) throw new Error(`session/new timed out after ${timeoutMs}ms`)
    if (created.error !== undefined) throw new Error(`session/new failed: ${created.error?.message ?? 'unknown error'}`)
    const value = { ...engineCatalog(engine, created.result), available: true, source: launch.source, fetchedAt: new Date().toISOString() }
    catalogs.set(engine, { at: Date.now(), value })
    // Best effort: not every adapter implements `session/close`.
    if (typeof created.result?.sessionId === 'string') {
      call('session/close', { sessionId: created.result.sessionId }).catch(() => undefined)
    }
    return value
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const detail = stderr.trim() === '' ? '' : ` (${stderr.trim().split('\n').pop().slice(0, 200)})`
    const value = {
      engine,
      label: ENGINE_LABELS[engine] ?? engine,
      available: false,
      models: [],
      error: `${message}${detail}`
    }
    catalogs.set(engine, { at: Date.now(), value })
    return value
  } finally {
    for (const settle of pending.values()) settle({ error: { message: 'connection closed' } })
    pending.clear()
    try { child.stdin?.end() } catch { /* already closed */ }
    try { child.kill('SIGKILL') } catch { /* already gone */ }
    await Promise.race([done, new Promise((resolve) => setTimeout(resolve, 1000))])
  }
}

/** One line describing an installed engine, without reading its model table. */
export function describeEngine(engine) {
  if (ENGINES.includes(engine) !== true) return { id: engine, label: engine, available: false, error: `unknown engine "${engine}"` }
  try {
    const launch = launchFor(engine)
    return { id: engine, label: ENGINE_LABELS[engine] ?? engine, available: true, source: launch.source }
  } catch (error) {
    return { id: engine, label: ENGINE_LABELS[engine] ?? engine, available: false, error: error instanceof Error ? error.message : String(error) }
  }
}

/** Every engine this module can drive, with whether it is installed. */
export function engineDirectory() {
  return ENGINES.map((engine) => describeEngine(engine))
}

export const EXTERNAL_ENGINES = ENGINES

/**
 * Answer one permission request. Every request must be answered: the CLI waits
 * forever otherwise.
 * @param {string} policy
 * @param {object} params
 */
function decidePermission(policy, params) {
  const options = Array.isArray(params?.options) ? params.options : []
  const kind = String(params?.toolCall?.kind ?? '')
  const title = String(params?.toolCall?.title ?? params?.toolCall?.name ?? '')
  const allowed = policy === 'auto' || READ_ONLY_KINDS.has(kind)
  const wanted = allowed
    // `allow_once` over `allow_always`: the CLI stops asking after an "always"
    // answer, and a request that never arrives leaves no line in the
    // transcript. One extra answer is cheaper than a silent approval.
    ? options.find((option) => String(option?.kind ?? '') === 'allow_once')
      ?? options.find((option) => String(option?.kind ?? '').startsWith('allow'))
      ?? options.find((option) => /allow/i.test(String(option?.optionId ?? '')))
    : options.find((option) => String(option?.kind ?? '').startsWith('reject'))
      ?? options.find((option) => /reject|deny/i.test(String(option?.optionId ?? '')))
      ?? options.find((option) => String(option?.kind ?? '').startsWith('allow') === false)
  const fallback = allowed ? options[0] : options[options.length - 1]
  const chosen = wanted ?? fallback
  return {
    allowed,
    kind,
    title,
    optionId: typeof chosen?.optionId === 'string' ? chosen.optionId : undefined,
    outcome: chosen?.optionId === undefined
      ? { outcome: 'cancelled' }
      : { outcome: 'selected', optionId: chosen.optionId }
  }
}

/**
 * Drive one turn to completion.
 *
 * Returns what the caller has to persist. Throws only for launch or protocol
 * failures; a turn that the CLI ends with a non-`end_turn` stop reason still
 * returns normally so the caller can record it.
 *
 * @param {object} input
 * @param {string} input.engine
 * @param {string} input.cwd
 * @param {string} input.prompt
 * @param {string} input.policy
 * @param {string} [input.sessionId]
 * @param {string} [input.model]
 * @param {string} [input.effort]
 * @param {number} [input.timeoutMs]
 * @param {AbortSignal} [input.signal]
 * @param {(cancel: () => void) => void} [input.onStart]
 */
async function runTurn(input) {
  const launch = launchFor(input.engine)
  const timeoutMs = typeof input.timeoutMs === 'number' && input.timeoutMs > 0 ? input.timeoutMs : DEFAULT_TIMEOUT_MS
  const child = spawn(launch.command, launch.args, {
    cwd: input.cwd,
    env: { ...process.env, ...launch.env },
    stdio: ['pipe', 'pipe', 'pipe'],
    windowsHide: true
  })

  const pending = new Map()
  const events = []
  const toolCalls = []
  const permissions = []
  const chunks = []
  let nextId = 1
  let buffer = ''
  let stderr = ''
  let finished = false
  let cancelRequested = false

  /** Write one JSON-RPC frame. A dead child swallows the write. */
  const send = (message) => {
    if (finished === true) return
    try { child.stdin.write(`${JSON.stringify(message)}\n`) } catch { /* the exit path reports it */ }
  }

  /** Send a request and wait for its reply. */
  const call = (method, params, waitMs) => new Promise((resolve) => {
    const id = nextId++
    const timer = setTimeout(() => {
      pending.delete(id)
      resolve({ timeout: true })
    }, waitMs ?? timeoutMs)
    pending.set(id, (message) => {
      clearTimeout(timer)
      resolve(message)
    })
    send({ jsonrpc: '2.0', id, method, params })
  })

  /** Stop the CLI: ask politely, then kill. */
  const cancel = () => {
    if (cancelRequested === true) return
    cancelRequested = true
    send({ jsonrpc: '2.0', method: 'session/cancel', params: { sessionId: input.sessionId } })
    setTimeout(() => { try { child.kill('SIGKILL') } catch { /* already gone */ } }, CANCEL_GRACE_MS).unref?.()
  }

  const settle = (id, message) => {
    const settleWith = pending.get(id)
    if (settleWith === undefined) return
    pending.delete(id)
    settleWith(message)
  }

  const handleLine = (line) => {
    const text = line.trim()
    if (text === '') return
    let message
    try { message = JSON.parse(text) } catch { return }
    if (message === null || typeof message !== 'object') return
    if (message.id !== undefined && message.method === undefined) {
      settle(message.id, message)
      return
    }
    if (message.method === 'session/update') {
      const update = message.params?.update ?? {}
      events.push({ method: message.method, params: message.params })
      const kind = String(update.sessionUpdate ?? '')
      if (kind === 'agent_message_chunk') {
        const body = update.content?.text
        if (typeof body === 'string') chunks.push(body)
      } else if (kind === 'tool_call' || kind === 'tool_call_update') {
        toolCalls.push({
          kind,
          name: String(update.name ?? update.title ?? ''),
          status: String(update.status ?? ''),
          title: String(update.title ?? '').slice(0, 200)
        })
      }
      return
    }
    if (message.method === 'session/request_permission') {
      const decision = decidePermission(input.policy, message.params ?? {})
      events.push({ method: message.method, params: message.params, decision })
      permissions.push({ kind: decision.kind, title: decision.title.slice(0, 200), allowed: decision.allowed, optionId: decision.optionId })
      send({ jsonrpc: '2.0', id: message.id, result: { outcome: decision.outcome } })
      return
    }
    if (message.id !== undefined) {
      // An unimplemented client method must still be answered, or the CLI waits.
      send({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: `method not supported: ${String(message.method)}` } })
    }
  }

  child.stdout?.setEncoding?.('utf8')
  child.stdout?.on('data', (chunk) => {
    buffer += chunk
    let index
    while ((index = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, index)
      buffer = buffer.slice(index + 1)
      handleLine(line)
    }
  })
  child.stderr?.setEncoding?.('utf8')
  child.stderr?.on('data', (chunk) => {
    stderr = `${stderr}${chunk}`
    if (stderr.length > 4000) stderr = stderr.slice(-4000)
  })

  const exited = new Promise((resolve) => {
    child.on('error', (error) => resolve({ error }))
    child.on('close', (code, signal) => resolve({ code, signal }))
  })

  const abort = () => cancel()
  input.signal?.addEventListener?.('abort', abort, { once: true })
  input.onStart?.(cancel)

  try {
    const initialized = await call('initialize', {
      protocolVersion: PROTOCOL_VERSION,
      clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false }
    })
    if (initialized.error !== undefined) {
      throw new Error(`initialize failed: ${initialized.error?.message ?? 'unknown error'}`)
    }
    if (initialized.timeout === true) throw new Error(`initialize timed out after ${timeoutMs}ms`)
    const capabilities = initialized.result?.agentCapabilities ?? {}

    let sessionId = input.sessionId
    let configOptions
    let sandboxRefused
    let modeRefused
    let mode
    const meta = sessionMeta(input.engine, input.policy)
    const sandbox = meta?.codex?.config?.sandbox_mode
    if (typeof sessionId !== 'string' || sessionId === '') {
      const created = await call('session/new', meta === undefined
        ? { cwd: input.cwd, mcpServers: [] }
        : { cwd: input.cwd, mcpServers: [], _meta: meta })
      if (created.error !== undefined || created.timeout === true) {
        throw new Error(`session/new failed: ${created.error?.message ?? 'timeout'}`)
      }
      sessionId = created.result?.sessionId
      configOptions = created.result?.configOptions
      if (typeof sessionId !== 'string' || sessionId === '') throw new Error('session/new returned no sessionId')
    } else {
      const resumeParams = meta === undefined
        ? { sessionId, cwd: input.cwd, mcpServers: [] }
        : { sessionId, cwd: input.cwd, mcpServers: [], _meta: meta }
      let resumed = await call('session/resume', resumeParams)
      // An adapter that predates this channel may reject the whole request.
      // Retrying without it keeps the turn alive at the cost of the sandbox.
      if (meta !== undefined && (resumed.error !== undefined || resumed.timeout === true)) {
        sandboxRefused = String(resumed.error?.message ?? 'timeout')
        resumed = await call('session/resume', { sessionId, cwd: input.cwd, mcpServers: [] })
      }
      if (resumed.error !== undefined || resumed.timeout === true) {
        throw new Error(`session/resume failed: ${resumed.error?.message ?? 'timeout'}`)
      }
      configOptions = resumed.result?.configOptions
    }

    /* agy carries the permission level in its mode. Applied after the session
       exists and before the prompt, so the very first turn runs under it. */
    const wantedMode = sessionMode(input.engine, input.policy)
    if (wantedMode !== undefined) {
      const set = await call('session/set_mode', { sessionId, modeId: wantedMode })
      if (set.timeout === true || set.error !== undefined) {
        modeRefused = String(set.error?.message ?? 'timeout')
      } else {
        mode = wantedMode
      }
    }

    /* Model selection goes through whichever RPC the adapter implements:
       ACP's own `session/set_model` (claude-code-acp and agy) or a `model`
       entry in `configOptions` (codex-acp, agy). Trying the first and falling
       back keeps one code path for all three. */
    const applied = []
    const optionEntries = Array.isArray(configOptions) ? configOptions : []
    const findOption = (pattern) => optionEntries.find((option) => pattern.test(String(option?.id ?? '')) || pattern.test(String(option?.category ?? '')))
    const applyModel = async (value) => {
      if (typeof value !== 'string' || value === '') return
      const direct = await call('session/set_model', { sessionId, modelId: value })
      if (direct.timeout !== true && direct.error === undefined) {
        applied.push({ id: 'model', value })
        return
      }
      const entry = findOption(/^model$/)
      if (entry === undefined) {
        applied.push({ id: 'model', value, refused: String(direct.error?.message ?? 'the adapter has no model selector') })
        return
      }
      const viaOption = await call('session/set_config_option', { sessionId, configId: entry.id, value })
      if (viaOption.timeout !== true && viaOption.error === undefined) applied.push({ id: String(entry.id), value })
      else applied.push({ id: String(entry.id), value, refused: String(viaOption.error?.message ?? 'timeout') })
    }
    const applyEffort = async (value) => {
      if (typeof value !== 'string' || value === '') return
      const entry = findOption(/effort|thought|reasoning/i)
      if (entry === undefined) {
        applied.push({ id: 'effort', value, refused: 'this engine exposes no reasoning effort' })
        return
      }
      const result = await call('session/set_config_option', { sessionId, configId: entry.id, value })
      if (result.timeout !== true && result.error === undefined) applied.push({ id: String(entry.id), value })
      else applied.push({ id: String(entry.id), value, refused: String(result.error?.message ?? 'timeout') })
    }
    await applyModel(input.model)
    await applyEffort(input.effort)

    const prompted = await call('session/prompt', {
      sessionId,
      prompt: [{ type: 'text', text: input.prompt }]
    }, timeoutMs)

    const answer = chunks.join('')
    if (prompted.timeout === true) {
      cancel()
      return { sessionId, stopReason: 'timeout', answer, toolCalls, permissions, events, stderr, configOptions, applied, sandbox, sandboxRefused, mode, modeRefused, timeout: true }
    }
    const stopReason = prompted.error !== undefined
      ? 'error'
      : String(prompted.result?.stopReason ?? 'unknown')
    return {
      sessionId,
      stopReason,
      answer,
      usage: prompted.result?.usage,
      toolCalls,
      permissions,
      events,
      stderr,
      configOptions,
      applied,
      sandbox,
      sandboxRefused,
      mode,
      modeRefused,
      error: prompted.error
    }
  } finally {
    input.signal?.removeEventListener?.('abort', abort)
    finished = true
    for (const settleWith of pending.values()) settleWith({ error: { message: 'connection closed' } })
    pending.clear()
    try { child.stdin?.end() } catch { /* already closed */ }
    try { child.kill('SIGTERM') } catch { /* already gone */ }
    const killer = setTimeout(() => { try { child.kill('SIGKILL') } catch { /* already gone */ } }, CANCEL_GRACE_MS)
    killer.unref?.()
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, CANCEL_GRACE_MS))])
    clearTimeout(killer)
  }
}

/**
 * Run one turn for a ledger entry, persist the transcript and the entry, and
 * return what the tools report.
 * @param {string} root
 * @param {object} session
 * @param {string} task
 * @param {object} options
 */
/** One turn of a ledger session. Exported so a test can drive a resume without a tool call. */
export async function externalTurn(root, session, task, options) {
  const turn = Number(session.turns ?? 0) + 1
  const startedAt = new Date().toISOString()
  const key = `${root}::${session.id}`
  const policy = options.policy ?? session.permission ?? 'auto'
  const cwd = typeof options.cwd === 'string' && options.cwd !== '' ? options.cwd : session.cwd

  const started = Date.now()
  try {
    const result = await runTurn({
      engine: session.engine,
      cwd,
      prompt: task,
      policy,
      sessionId: session.sessionId,
      model: options.model ?? session.model,
      effort: options.effort ?? session.effort,
      timeoutMs: options.timeoutMs,
      signal: options.signal,
      onStart: (cancel) => { active.set(key, { cancel, startedAt: Date.now() }) }
    })
    const elapsedMs = Date.now() - started
    const lines = [{ type: 'header', at: startedAt, turn, id: session.id, engine: session.engine, sessionId: result.sessionId, cwd, model: result.applied.length > 0 ? result.applied : (session.model ?? ''), policy, sandbox: result.sandbox, mode: result.mode, task }]
    for (const event of result.events) lines.push({ type: 'event', at: new Date().toISOString(), ...event })
    const answer = result.answer
    lines.push({
      type: 'result',
      at: new Date().toISOString(),
      turn,
      stopReason: result.stopReason,
      elapsedMs,
      usage: result.usage,
      toolCalls: result.toolCalls,
      permissions: result.permissions,
      sha256: createHash('sha256').update(answer).digest('hex'),
      answer,
      stderr: result.stderr.trim() === '' ? undefined : result.stderr.trim()
    })
    const file = transcriptFile(root, session.id, turn)
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(file, `${lines.map((line) => JSON.stringify(line)).join('\n')}\n`, 'utf8')

    const next = {
      ...session,
      sessionId: result.sessionId,
      cwd,
      turns: turn,
      lastTurnAt: new Date().toISOString(),
      status: result.stopReason === 'end_turn' ? 'idle' : result.stopReason,
      permission: policy,
      sandbox: result.sandbox,
      mode: result.mode
    }
    if (result.applied.some((entry) => entry.id.includes('model'))) {
      next.model = result.applied.find((entry) => entry.id.includes('model'))?.value
    }
    writeSession(root, session.id, next)
    return {
      ok: true,
      id: session.id,
      turn,
      engine: session.engine,
      sessionId: result.sessionId,
      stopReason: result.stopReason,
      elapsedMs,
      answer,
      toolCalls: result.toolCalls,
      permissions: result.permissions,
      sandbox: result.sandbox,
      sandboxRefused: result.sandboxRefused,
      mode: result.mode,
      modeRefused: result.modeRefused,
      transcript: path.relative(root, file).split(path.sep).join('/'),
      stderr: result.stderr.trim() === '' ? undefined : result.stderr.trim().slice(-600)
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    const file = transcriptFile(root, session.id, turn)
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true })
      fs.writeFileSync(file, `${JSON.stringify({ type: 'header', at: startedAt, turn, id: session.id, engine: session.engine, policy, task })}\n${JSON.stringify({ type: 'failure', at: new Date().toISOString(), message })}\n`, 'utf8')
    } catch { /* the failure below is the report */ }
    writeSession(root, session.id, { ...session, status: 'failed', lastTurnAt: new Date().toISOString() })
    return { ok: false, id: session.id, turn, error: message }
  } finally {
    active.delete(key)
  }
}

/**
 * Apply a ledger change after a fire-and-forget turn settles. Nothing else
 * observes the result, so a failure only shows up in the transcript.
 */
function runDetached(root, session, task, options) {
  const key = `${root}::${session.id}`
  const running = externalTurn(root, session, task, options)
  active.set(key, { cancel: () => undefined, startedAt: Date.now() })
  const settled = running.finally(() => { active.delete(key) })
  settled.catch(() => undefined)
  return settled
}

/**
 * Start an external collaborator with a first task, without a tool call.
 *
 * The teammate spawn path uses this when a role's route names an external
 * engine: same ledger, same transcript, same tool surface afterwards
 * (`research_external_send`), but reached from the settings page instead of
 * from `research_external_spawn`.
 *
 * @param {string} root project root
 * @param {object} spec
 * @param {string} spec.engine
 * @param {string} spec.task
 * @param {string} [spec.label]
 * @param {string} [spec.cwd]
 * @param {string} [spec.model]
 * @param {string} [spec.effort]
 * @param {'auto'|'read-only'} [spec.permission]
 * @param {AbortSignal} [spec.signal]
 */
export async function spawnExternalCollaborator(root, spec) {
  const engine = typeof spec?.engine === 'string' ? spec.engine : ''
  if (ENGINES.includes(engine) !== true) throw new Error(`unknown engine "${engine}"; use one of ${ENGINES.join(', ')}`)
  const task = typeof spec?.task === 'string' ? spec.task.trim() : ''
  if (task === '') throw new Error('a first task is required')
  const cwd = typeof spec?.cwd === 'string' && spec.cwd !== '' ? spec.cwd : root
  // Resolve the launcher before the ledger exists, so an uninstalled CLI leaves
  // no half-configured collaborator behind.
  launchFor(engine)

  const id = nextSessionId(root)
  const session = {
    id,
    engine,
    sessionId: undefined,
    cwd,
    label: typeof spec?.label === 'string' && spec.label.trim() !== '' ? spec.label.trim().slice(0, 40) : engine,
    model: typeof spec?.model === 'string' && spec.model !== '' ? spec.model : undefined,
    effort: typeof spec?.effort === 'string' && spec.effort !== '' ? spec.effort : undefined,
    permission: spec?.permission === 'read-only' ? 'read-only' : 'auto',
    turns: 0,
    createdAt: new Date().toISOString(),
    status: 'starting',
    archived: false
  }
  writeSession(root, id, session)
  return await externalTurn(root, session, task, {
    policy: session.permission,
    model: session.model,
    effort: session.effort,
    signal: spec?.signal
  })
}

/** Compact one-line model label for a ledger entry. */
function modelLabel(session) {
  const model = typeof session.model === 'string' ? session.model : ''
  const effort = typeof session.effort === 'string' ? session.effort : ''
  if (model === '') return session.engine
  return effort === '' ? `${session.engine}/${model}` : `${session.engine}/${model} (${effort})`
}

function renderFailure(_args, value) {
  return [{ type: 'text', text: `External collaborator failed: ${String(value?.error ?? 'unknown error')}` }]
}

function renderTurn(_args, value) {
  if (value?.ok === false) return renderFailure(_args, value)
  const lines = []
  lines.push(`${value.id} · ${value.engine} · turn ${value.turn} · ${value.stopReason} · ${value.elapsedMs}ms`)
  if (value.sessionId !== undefined) lines.push(`session: ${value.sessionId}`)
  if (typeof value.sandbox === 'string' && value.sandbox !== '') lines.push(`sandbox: ${value.sandbox} (set for this session)`)
  if (typeof value.sandboxRefused === 'string' && value.sandboxRefused !== '') {
    lines.push(`sandbox: not applied — the adapter refused the override (${value.sandboxRefused}), so this turn ran under the CLI's own sandbox setting`)
  }
  if (typeof value.mode === 'string' && value.mode !== '') lines.push(`mode: ${value.mode} (set for this session)`)
  if (typeof value.modeRefused === 'string' && value.modeRefused !== '') {
    lines.push(`mode: not applied — the adapter refused it (${value.modeRefused}), so this turn ran in the CLI's default mode`)
  }
  const permissions = Array.isArray(value.permissions) ? value.permissions : []
  if (permissions.length > 0) {
    for (const permission of permissions) {
      lines.push(`- ${permission.allowed ? 'allowed' : 'refused'} ${permission.kind === '' ? '' : `${permission.kind} `}${permission.title}`.trim())
    }
    if (value.stopReason === 'cancelled' && permissions.every((permission) => permission.allowed === false)) {
      lines.push('the CLI stopped the turn after a refused permission, so the answer is empty; the work needed a write or a command, and this collaborator is set to read-only')
    }
  }
  if (Array.isArray(value.toolCalls) && value.toolCalls.length > 0) {
    const names = []
    for (const call of value.toolCalls) if (call.name !== '' && names.includes(call.name) === false) names.push(call.name)
    if (names.length > 0) lines.push(`tools: ${names.slice(0, 12).join(', ')}`)
  }
  lines.push('---')
  const answer = String(value.answer ?? '')
  lines.push(answer === '' ? '(the collaborator returned no text)' : answer)
  if (value.transcript !== undefined) lines.push('---', `transcript: ${value.transcript}`)
  if (value.stderr !== undefined) lines.push(`stderr: ${value.stderr}`)
  return [{ type: 'text', text: lines.join('\n') }]
}

function renderList(_args, value) {
  if (value?.error !== undefined) return renderFailure(_args, value)
  const rows = Array.isArray(value?.collaborators) ? value.collaborators : []
  if (rows.length === 0) return [{ type: 'text', text: 'No external collaborators in this project.' }]
  const lines = [`${rows.length} external collaborator${rows.length === 1 ? '' : 's'}:`]
  for (const row of rows) {
    const turns = Number(row.turns ?? 0)
    const when = typeof row.lastTurnAt === 'string' ? row.lastTurnAt.replace('T', ' ').slice(0, 16) : 'never'
    lines.push(`- ${row.id} · ${row.label} · ${modelLabel(row)} · ${row.running ? 'running' : row.status} · ${turns} turn${turns === 1 ? '' : 's'} · last ${when}`)
  }
  return [{ type: 'text', text: lines.join('\n') }]
}

function renderRead(_args, value) {
  if (value?.error !== undefined) return renderFailure(_args, value)
  const lines = []
  lines.push(`${value.id} · turn ${value.turn} · ${value.stopReason ?? 'unknown'}`)
  lines.push('---')
  lines.push(String(value.answer ?? '(no answer text)'))
  if (value.transcript !== undefined) lines.push('---', `transcript: ${value.transcript}`)
  return [{ type: 'text', text: lines.join('\n') }]
}

/**
 * Read the newest finished turn of a collaborator. Used when a detached turn
 * has landed and the Lead comes back for the answer.
 */
function newestTurn(root, id) {
  const dir = path.join(externalDir(root), id)
  let names
  try { names = fs.readdirSync(dir) } catch { return undefined }
  const turns = names
    .filter((entry) => /^\d{4}\.jsonl$/.test(entry))
    .map((entry) => Number(entry.slice(0, 4)))
    .filter((turn) => Number.isFinite(turn))
    .sort((left, right) => left - right)
  return turns.length === 0 ? undefined : turns[turns.length - 1]
}

function readTurnResult(root, id, turn) {
  const file = transcriptFile(root, id, turn)
  let text
  try { text = fs.readFileSync(file, 'utf8') } catch { return undefined }
  let result
  for (const line of text.split('\n')) {
    if (line.trim() === '') continue
    let parsed
    try { parsed = JSON.parse(line) } catch { continue }
    if (parsed?.type === 'result') result = parsed
    else if (parsed?.type === 'failure') result = { stopReason: 'failed', answer: parsed.message }
  }
  return result
}

export function apply(ctx) {
  ctx.effect(() => () => {
    for (const handle of active.values()) {
      try { handle.cancel() } catch { /* the process is already gone */ }
    }
    active.clear()
  })

  /* Each registration is guarded: a host that refuses one tool (a schema this
     build does not accept) must lose that tool, not the whole preset. The
     subsystem is an addition to a working team, so it fails soft. */
  const register = (definition) => {
    try {
      ctx.tools.register(definition)
    } catch (error) {
      ctx.logger?.warn?.(`research-external: could not register ${definition.name}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }

  register({
    name: 'research_external_spawn',
    description: 'Start an external collaborator: a helper session owned by another agent CLI (codex, agy, claude) rather than by this team. Use it for work that needs another model point of view or a long independent run. The collaborator is not a team member: list_agents cannot see it, send_message cannot reach it, and it does not own a worklog item. Continue it with research_external_send. One turn runs one CLI process and the CLI keeps the conversation, so later turns survive a DSH restart.',
    parameters: {
      type: 'object',
      properties: {
        engine: { type: 'string', enum: ENGINES.slice(), description: 'Which CLI to drive.' },
        task: { type: 'string', description: 'First task, written as a complete and self-contained instruction.' },
        label: { type: 'string', description: 'Name shown in the panel and the ledger, for example codex-reviewer. Defaults to the engine name.' },
        cwd: { type: 'string', description: 'Working directory for the CLI. Defaults to the project root; a relative path resolves against it.' },
        model: { type: 'string', description: 'Model id for the CLI. Omit for the CLI default.' },
        effort: { type: 'string', description: 'Reasoning effort for the CLI, when the engine exposes one.' },
        permission: { type: 'string', enum: ['auto', 'read-only'], description: 'auto allows every permission request the CLI raises. read-only allows reads and refuses writes, deletions and commands, because a shell command can write; a refused request ends the turn with an empty answer. Defaults to auto.' }
      },
      required: ['engine', 'task'],
      additionalProperties: false
    },
    output: { schema: {}, render: renderTurn },
    async execute(args, exec) {
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { ok: false, error: 'no project root: this tool needs a session with a working directory' }
      const engine = String(args?.engine ?? '')
      if (ENGINES.includes(engine) === false) return { ok: false, error: `unknown engine "${engine}"; use one of ${ENGINES.join(', ')}` }
      const task = typeof args?.task === 'string' ? args.task.trim() : ''
      if (task === '') return { ok: false, error: 'task is required' }
      const cwd = typeof args?.cwd === 'string' && args.cwd !== ''
        ? (path.isAbsolute(args.cwd) ? args.cwd : path.join(root, args.cwd))
        : root

      try { launchFor(engine) } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : String(error) }
      }

      const id = nextSessionId(root)
      const session = {
        id,
        engine,
        sessionId: undefined,
        cwd,
        label: typeof args?.label === 'string' && args.label.trim() !== '' ? args.label.trim().slice(0, 40) : engine,
        model: typeof args?.model === 'string' && args.model !== '' ? args.model : undefined,
        effort: typeof args?.effort === 'string' && args.effort !== '' ? args.effort : undefined,
        permission: args?.permission === 'read-only' ? 'read-only' : 'auto',
        turns: 0,
        createdAt: new Date().toISOString(),
        status: 'starting',
        archived: false
      }
      writeSession(root, id, session)

      const options = { policy: session.permission, model: session.model, effort: session.effort, cwd, signal: exec?.signal }
      const started = externalTurn(root, session, task, options)
      if (args?.wait === false) {
        const key = `${root}::${id}`
        active.set(key, { cancel: () => undefined, startedAt: Date.now() })
        started.catch(() => undefined).finally(() => { active.delete(key) })
        return { ok: true, id, turn: 1, engine, status: 'running' }
      }
      return await started
    }
  })

  register({
    name: 'research_external_send',
    description: 'Send one more turn to an external collaborator started with research_external_spawn. The CLI resumes its own session, so the collaborator still remembers earlier turns. Returns the answer text; read the transcript path it reports when you need the raw tool output.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Collaborator id, for example ext-01.' },
        task: { type: 'string', description: 'The next instruction.' },
        wait: { type: 'boolean', description: 'false starts the turn in the background and returns at once; read the result later with research_external_read. Defaults to true.' },
        timeout_ms: { type: 'number', description: 'Abandon the turn after this many milliseconds. Defaults to 1200000.' }
      },
      required: ['id', 'task'],
      additionalProperties: false
    },
    output: { schema: {}, render: renderTurn },
    async execute(args, exec) {
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { ok: false, error: 'no project root' }
      const id = String(args?.id ?? '')
      const session = readSession(root, id)
      if (session === undefined) return { ok: false, error: `no external collaborator "${id}" in this project` }
      if (session.archived === true) return { ok: false, error: `"${id}" is archived` }
      if (active.has(`${root}::${id}`)) return { ok: false, error: `"${id}" is already running a turn; wait for it or call research_external_stop` }
      const task = typeof args?.task === 'string' ? args.task.trim() : ''
      if (task === '') return { ok: false, error: 'task is required' }
      const options = {
        policy: session.permission,
        model: session.model,
        effort: session.effort,
        timeoutMs: typeof args?.timeout_ms === 'number' ? args.timeout_ms : undefined,
        signal: exec?.signal
      }
      if (args?.wait === false) {
        runDetached(root, session, task, options)
        return { ok: true, id, turn: Number(session.turns ?? 0) + 1, engine: session.engine, status: 'running' }
      }
      const key = `${root}::${id}`
      const started = externalTurn(root, session, task, options)
      active.set(key, { cancel: () => undefined, startedAt: Date.now() })
      started.catch(() => undefined).finally(() => { active.delete(key) })
      return await started
    }
  })

  register({
    name: 'research_external_read',
    description: 'Read what an external collaborator returned for one turn, without starting a new turn. Use it after research_external_send with wait: false, or to recover an answer from an earlier turn.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Collaborator id.' },
        turn: { type: 'number', description: 'Turn number to read. Defaults to the newest finished turn.' },
        tail: { type: 'number', description: 'Also return this many trailing transcript lines (at most 60).' }
      },
      required: ['id'],
      additionalProperties: false
    },
    output: { schema: {}, render: renderRead },
    async execute(args, exec) {
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { ok: false, error: 'no project root' }
      const id = String(args?.id ?? '')
      const session = readSession(root, id)
      if (session === undefined) return { ok: false, error: `no external collaborator "${id}" in this project` }
      const turn = typeof args?.turn === 'number' && Number.isFinite(args.turn) ? args.turn : newestTurn(root, id)
      if (turn === undefined) return { ok: false, error: `"${id}" has not finished a turn yet` }
      const result = readTurnResult(root, id, turn)
      if (result === undefined) return { ok: false, error: `no transcript for turn ${turn}` }
      const file = transcriptFile(root, id, turn)
      const value = {
        ok: true,
        id,
        turn,
        stopReason: result.stopReason,
        answer: result.answer,
        transcript: path.relative(root, file).split(path.sep).join('/')
      }
      const tail = typeof args?.tail === 'number' ? Math.max(0, Math.min(MAX_TAIL, Math.floor(args.tail))) : 0
      if (tail > 0) {
        const lines = fs.readFileSync(file, 'utf8').split('\n').filter((line) => line.trim() !== '')
        value.tail = lines.slice(-tail)
      }
      return value
    }
  })

  register({
    name: 'research_external_list',
    description: 'List the external collaborators of this project with their engine, model, status and last turn time. Filter by status when you only want the ones still running.',
    parameters: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'Only show collaborators whose status matches: running, idle, failed or timeout.' }
      },
      additionalProperties: false
    },
    output: { schema: {}, render: renderList },
    async execute(args, exec) {
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'no project root' }
      const wanted = typeof args?.status === 'string' ? args.status.toLowerCase() : ''
      let rows = listExternalCollaborators(root).filter((row) => row.archived !== true)
      if (wanted !== '') {
        rows = rows.filter((row) => (row.running ? 'running' : String(row.status ?? 'idle')).toLowerCase() === wanted)
      }
      return { collaborators: rows }
    }
  })

  register({
    name: 'research_external_stop',
    description: 'Stop the turn an external collaborator is running right now. The CLI session is kept, so research_external_send still works afterwards.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', description: 'Collaborator id.' } },
      required: ['id'],
      additionalProperties: false
    },
    output: {
      schema: {},
      render(args, value) {
        if (value?.error !== undefined) return renderFailure(args, value)
        return [{ type: 'text', text: value?.stopped === true ? `Stopped ${value.id}.` : `${value?.id ?? 'that collaborator'} was not running a turn.` }]
      }
    },
    async execute(args, exec) {
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'no project root' }
      const id = String(args?.id ?? '')
      const handle = active.get(`${root}::${id}`)
      if (handle === undefined) {
        const session = readSession(root, id)
        if (session === undefined) return { error: `no external collaborator "${id}" in this project` }
        return { id, stopped: false }
      }
      try { handle.cancel() } catch { /* the process is already gone */ }
      active.delete(`${root}::${id}`)
      return { id, stopped: true }
    }
  })

  register({
    name: 'research_external_delete',
    description: 'Remove an external collaborator from this project. The default keeps the CLI session on disk and only deletes the local ledger entry and transcripts, so nothing is lost that another DSH session could resume; hard: true also asks the CLI to forget the session when the engine supports it.',
    parameters: {
      type: 'object',
      properties: {
        id: { type: 'string', description: 'Collaborator id.' },
        hard: { type: 'boolean', description: 'Also drop the CLI-side session. Defaults to false.' }
      },
      required: ['id'],
      additionalProperties: false
    },
    output: {
      schema: {},
      render(args, value) {
        if (value?.error !== undefined) return renderFailure(args, value)
        return [{ type: 'text', text: `Deleted ${value.id}${value.hard === true ? ' and its CLI session' : ' (the CLI session was kept)'}.` }]
      }
    },
    async execute(args, exec) {
      const root = await projectRootOf(ctx, exec)
      if (root === undefined) return { error: 'no project root' }
      const id = String(args?.id ?? '')
      const session = readSession(root, id)
      if (session === undefined) return { error: `no external collaborator "${id}" in this project` }
      const handle = active.get(`${root}::${id}`)
      if (handle !== undefined) {
        try { handle.cancel() } catch { /* already gone */ }
        active.delete(`${root}::${id}`)
      }
      const dir = path.join(externalDir(root), id)
      if (args?.hard === true && typeof session.sessionId === 'string' && session.sessionId !== '') {
        const launch = launchFor(session.engine)
        const child = spawn(launch.command, launch.args, {
          cwd: session.cwd,
          env: { ...process.env, ...launch.env },
          stdio: ['pipe', 'pipe', 'pipe'],
          windowsHide: true
        })
        await new Promise((resolve) => {
          let buffer = ''
          const done = () => { try { child.kill('SIGKILL') } catch { /* already gone */ } resolve(undefined) }
          const timer = setTimeout(done, 15000)
          const send = (message) => { try { child.stdin.write(`${JSON.stringify(message)}\n`) } catch { /* ignore */ } }
          child.stdout?.setEncoding?.('utf8')
          child.stdout?.on('data', (chunk) => {
            buffer += chunk
            let index
            while ((index = buffer.indexOf('\n')) >= 0) {
              const line = buffer.slice(0, index)
              buffer = buffer.slice(index + 1)
              let message
              try { message = JSON.parse(line) } catch { continue }
              if (message?.id === 2) { clearTimeout(timer); done() }
            }
          })
          child.on('error', () => { clearTimeout(timer); done() })
          send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: PROTOCOL_VERSION, clientCapabilities: { fs: { readTextFile: false, writeTextFile: false }, terminal: false } } })
          setTimeout(() => send({ jsonrpc: '2.0', id: 2, method: 'session/close', params: { sessionId: session.sessionId } }), 300)
        })
      }
      fs.rmSync(dir, { recursive: true, force: true })
      return { id, hard: args?.hard === true }
    }
  })
}
