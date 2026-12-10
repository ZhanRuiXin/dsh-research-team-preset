/**
 * Host half of the Research Team model-profile settings page.
 *
 * A top-level plugin row (`research-team-settings`) that:
 * - loads `$DSH_HOME/research-team-settings.json` into the shared store;
 * - serves GET/POST `/api/dsh-research-team-settings` for the Web GUI page
 *   registered by this bundle's client half;
 * - writes the file and updates the store, so the next teammate spawn sees
 *   the selected profile without restarting.
 *
 * The settings file supports several named team profiles:
 *
 *   {
 *     "version": 2,
 *     "activeProfileId": "default",
 *     "profiles": [
 *       { "id": "default", "name": "默认配置", "roles": { "advisor": { ... } } }
 *     ]
 *   }
 *
 * A legacy file (`{ roles: { ... } }` or a bare role map) is migrated in
 * memory to a single profile named 默认配置; the file itself is only written
 * on the next save.
 *
 * The page is registered at
 * `plugins.row.config` key `dsh-research-team-preset#research-team-settings`.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { ROLE_AGENTS, ROLE_NAMES, getSettings, normalizeAgent, setSettings, setSettingsLoader } from '../plugin/settings-store.js'
/*
 * The engine helpers start child processes, so they are loaded on demand: the
 * settings row must mount even on a host where that module cannot be imported,
 * because a broken settings row would take the whole Plugins page with it. A
 * failure is reported through the route instead.
 */
async function externalModule() {
  try {
    return await import('../plugin/external.js')
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

export const name = 'research-team-settings'

export const inject = ['webServer']

const ROUTE = '/api/dsh-research-team-settings'
const ENGINES_ROUTE = '/api/dsh-research-team-settings/engines'
const CATALOG_ROUTE = '/api/dsh-research-team-settings/catalog'
const MAX_BODY = 256 * 1024
const MAX_PROFILES = 50
const MAX_NAME = 60
const PROFILE_ID = /^[A-Za-z0-9_-]{1,64}$/
const LEGACY_PROFILE_ID = 'default'
const LEGACY_PROFILE_NAME = '默认配置'

function settingsPath() {
  const home = typeof process.env.DSH_HOME === 'string' && process.env.DSH_HOME !== ''
    ? process.env.DSH_HOME
    : path.join(os.homedir(), '.dsh')
  return path.join(home, 'research-team-settings.json')
}

function text(value) {
  return typeof value === 'string' ? value.trim() : ''
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : undefined
}

function freshId(used) {
  let id
  do {
    id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  } while (used.has(id))
  return id
}

function normalizeRoles(input) {
  const source = object(input) ?? {}
  const roles = {}
  for (const role of ROLE_NAMES) {
    const value = object(source[role]) ?? {}
    const agent = normalizeAgent(value.agent)
    const provider = text(value.provider)
    const model = text(value.model)
    // A DSH route needs a provider and a model; an external engine needs the
    // model id alone, because `provider` names a DSH provider.
    const paired = model !== '' && (agent !== 'dsh' || provider !== '')
    roles[role] = {
      agent,
      provider: paired && agent === 'dsh' ? provider : '',
      model: paired ? model : '',
      reasoningEffort: paired ? text(value.reasoningEffort) : ''
    }
  }
  return roles
}

/**
 * Strict profile list validation for POST bodies. Throws an Error whose
 * message is shown to the settings page, so a bad save never drops profiles.
 */
/*
 * A rejected save carries a stable code and the values that fill the copy, so
 * the settings page reports it in the reader's language instead of showing the
 * server-side string. The message stays for logs and older clients.
 */
function invalid(code, message, params) {
  const error = new Error(message)
  error.code = code
  error.params = params ?? {}
  return error
}

function parseProfiles(value) {
  if (!Array.isArray(value) || value.length === 0) throw invalid('settings.profiles.none', '至少需要一套团队配置')
  if (value.length > MAX_PROFILES) throw invalid('settings.profiles.too-many', `团队配置最多 ${MAX_PROFILES} 套`, { max: MAX_PROFILES })
  const names = new Set()
  const ids = new Set()
  return value.map((item, index) => {
    const source = object(item)
    if (source === undefined) throw invalid('settings.profile.not-object', `第 ${index + 1} 套团队配置格式不正确`, { index: index + 1 })
    const name = text(source.name)
    if (name === '') throw invalid('settings.profile.no-name', `第 ${index + 1} 套团队配置缺少名称`, { index: index + 1 })
    if (name.length > MAX_NAME) throw invalid('settings.profile.name-too-long', `团队配置名称「${name.slice(0, 16)}…」超过 ${MAX_NAME} 个字符`, { name: `${name.slice(0, 16)}…`, max: MAX_NAME })
    if (names.has(name)) throw invalid('settings.profile.name-duplicate', `团队配置名称「${name}」重复，请改成唯一名称`, { name })
    names.add(name)
    let id = text(source.id)
    if (id !== '' && !PROFILE_ID.test(id)) throw invalid('settings.profile.id-invalid', `团队配置「${name}」的内部 id 不合法`, { name })
    if (id !== '') {
      if (ids.has(id)) throw invalid('settings.profile.id-duplicate', `团队配置「${name}」的内部 id 与其他配置重复`, { name })
      ids.add(id)
    } else {
      id = freshId(ids)
    }
    ids.add(id)
    return { id, name, roles: normalizeRoles(source.roles) }
  })
}

/** Tolerant single-profile normalization used for loading and migration. */
function normalizeProfile(source, index, usedIds, usedNames) {
  const raw = object(source) ?? {}
  let id = text(raw.id)
  if (!PROFILE_ID.test(id) || usedIds.has(id)) id = freshId(usedIds)
  usedIds.add(id)
  let name = text(raw.name).slice(0, MAX_NAME)
  if (name === '') name = `配置 ${index + 1}`
  if (usedNames.has(name)) {
    let suffix = 2
    while (usedNames.has(`${name} (${suffix})`)) suffix += 1
    name = `${name} (${suffix})`
  }
  usedNames.add(name)
  return { id, name, roles: normalizeRoles(raw.roles ?? raw) }
}

/**
 * Tolerant normalization of a whole settings object. Accepts the version-2
 * shape, the legacy `{ roles }` shape, and a bare role map; always returns at
 * least one profile and an activeProfileId that points at one of them.
 */
export function normalizeSettings(input) {
  const source = object(input) ?? {}
  let rawProfiles
  if (Array.isArray(source.profiles)) {
    rawProfiles = source.profiles
  } else if (source.roles !== undefined) {
    rawProfiles = [{ id: LEGACY_PROFILE_ID, name: LEGACY_PROFILE_NAME, roles: source.roles }]
  } else if (Object.keys(source).length > 0) {
    rawProfiles = [{ id: LEGACY_PROFILE_ID, name: LEGACY_PROFILE_NAME, roles: source }]
  } else {
    rawProfiles = [{ id: LEGACY_PROFILE_ID, name: LEGACY_PROFILE_NAME, roles: {} }]
  }
  if (rawProfiles.length === 0) rawProfiles = [{ id: LEGACY_PROFILE_ID, name: LEGACY_PROFILE_NAME, roles: {} }]
  const usedIds = new Set()
  const usedNames = new Set()
  const profiles = rawProfiles.slice(0, MAX_PROFILES).map((item, index) => normalizeProfile(item, index, usedIds, usedNames))
  const wanted = text(source.activeProfileId)
  const activeProfileId = profiles.some((profile) => profile.id === wanted) ? wanted : profiles[0].id
  return { version: 2, activeProfileId, profiles }
}

/**
 * Parse a POST body. The version-2 shape replaces the whole profile list; a
 * legacy `{ roles }` (or bare role map) body replaces only the roles of the
 * active profile so older scripts cannot silently drop the other profiles.
 */
function parseBody(body, current) {
  const source = object(body)
  if (source === undefined) throw invalid('settings.body.not-object', '请求体必须是 JSON 对象')
  if (Array.isArray(source.profiles)) {
    const profiles = parseProfiles(source.profiles)
    const wanted = text(source.activeProfileId)
    const activeProfileId = profiles.some((profile) => profile.id === wanted) ? wanted : profiles[0].id
    return { version: 2, activeProfileId, profiles }
  }
  const legacyRoles = source.roles !== undefined || ROLE_NAMES.some((role) => source[role] !== undefined)
  if (!legacyRoles) throw invalid('settings.body.no-profiles', '请求体缺少 profiles')
  const settings = normalizeSettings(current)
  const activeIndex = Math.max(0, settings.profiles.findIndex((profile) => profile.id === settings.activeProfileId))
  settings.profiles = settings.profiles.map((profile, index) => index === activeIndex
    ? { ...profile, roles: normalizeRoles(source.roles !== undefined ? source.roles : source) }
    : profile)
  return settings
}

function load(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
    return normalizeSettings(parsed)
  } catch {
    return undefined
  }
}

function save(file, settings) {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, `${JSON.stringify(settings, null, 2)}\n`, 'utf8')
}

function payload(settings) {
  const profiles = Array.isArray(settings.profiles) ? settings.profiles : []
  const active = profiles.find((profile) => profile.id === settings.activeProfileId) ?? profiles[0]
  return {
    ok: true,
    version: 2,
    activeProfileId: settings.activeProfileId,
    profiles,
    roles: active === undefined ? normalizeRoles({}) : active.roles,
    // The settings page renders one runtime picker per role; the host owns the
    // list so a client cannot invent an engine name.
    agents: ROLE_AGENTS.slice()
  }
}

function json(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(value))
}

function trusted(req) {
  const origin = req.headers === undefined ? undefined : req.headers.origin
  if (typeof origin !== 'string' || origin === '') return true
  try {
    const parsed = new URL(origin)
    const host = req.headers === undefined ? undefined : req.headers.host
    if (typeof host === 'string' && parsed.host === host) return true
    return parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '::1' || parsed.hostname === '[::1]'
  } catch {
    return false
  }
}

/**
 * Register an exact route, and reuse the existing one when a reload already
 * mounted it (the route table refuses a second registration of one path).
 */
function registerRoute(ctx, path, handler) {
  try {
    const dispose = ctx.webServer.register({ kind: 'exact', path, handler })
    return typeof dispose === 'function' ? dispose : () => {}
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    // Any already-mounted exact route means this row is being re-applied: the
    // handler from the first mount already serves the same store.
    if (!message.includes('webserver: duplicate exact route')) throw error
    return () => {}
  }
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > MAX_BODY) {
        reject(invalid('settings.body.too-large', 'settings body is too large'))
        req.destroy()
        return
      }
      chunks.push(Buffer.from(chunk))
    })
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
  })
}

export function apply(ctx) {
  const file = settingsPath()
  setSettingsLoader(() => load(file))
  setSettings(load(file) ?? normalizeSettings(undefined))

  const handler = async (req, res) => {
    try {
      if (!trusted(req)) {
        json(res, 403, { ok: false, code: 'settings.untrusted', error: 'settings requests must come from the local GUI' })
        return
      }
      if (req.method === 'GET') {
        json(res, 200, payload(getSettings()))
        return
      }
      if (req.method !== 'POST') {
        json(res, 405, { ok: false, code: 'settings.method', error: 'method not allowed' })
        return
      }
      const body = await readJson(req)
      const next = parseBody(body, getSettings())
      save(file, next)
      setSettings(next)
      json(res, 200, payload(next))
    } catch (error) {
      json(res, 400, {
        ok: false,
        code: typeof error?.code === 'string' ? error.code : '',
        params: error?.params !== null && typeof error?.params === 'object' ? error.params : {},
        error: error instanceof Error ? error.message : String(error)
      })
    }
  }

  // The host can re-apply this bundle inside one process (a profile reload or
  // a hot reload after a plugin change). The route table refuses a second exact
  // path, but the handler from the first mount already serves this store, so an
  // already-mounted route is reused instead of failing the row at startup.
  const dispose = registerRoute(ctx, ROUTE, handler)

  /* Reading a CLI's model table starts that CLI, so it lives on its own route
     and the settings page asks for it only when a role actually picks an
     external engine. `?refresh=1` bypasses the ten-minute table cache. */
  const enginesHandler = async (req, res) => {
    try {
      if (!trusted(req)) {
        json(res, 403, { ok: false, code: 'settings.untrusted', error: 'settings requests must come from the local GUI' })
        return
      }
      if (req.method !== 'GET') {
        json(res, 405, { ok: false, code: 'settings.method', error: 'method not allowed' })
        return
      }
      const module = await externalModule()
      if (module.error !== undefined) {
        json(res, 200, { ok: true, engines: [{ id: 'codex', label: 'Codex', available: false, error: module.error }, { id: 'agy', label: 'Antigravity', available: false, error: module.error }, { id: 'claude', label: 'Claude Code', available: false, error: module.error }] })
        return
      }
      json(res, 200, { ok: true, engines: module.engineDirectory() })
    } catch (error) {
      json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  }

  const catalogHandler = async (req, res) => {
    try {
      if (!trusted(req)) {
        json(res, 403, { ok: false, code: 'settings.untrusted', error: 'settings requests must come from the local GUI' })
        return
      }
      if (req.method !== 'GET') {
        json(res, 405, { ok: false, code: 'settings.method', error: 'method not allowed' })
        return
      }
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const engine = url.searchParams.get('engine') ?? ''
      if (engine === '') {
        json(res, 400, { ok: false, code: 'settings.catalog.no-engine', error: 'the catalog route needs ?engine=' })
        return
      }
      const module = await externalModule()
      if (module.error !== undefined) {
        json(res, 200, { ok: true, catalog: { engine, label: engine, available: false, models: [], error: module.error } })
        return
      }
      const value = await module.readEngineCatalog(engine, { refresh: url.searchParams.get('refresh') === '1' })
      json(res, 200, { ok: true, catalog: value })
    } catch (error) {
      json(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
    }
  }

  const disposeEngine = registerRoute(ctx, ENGINES_ROUTE, enginesHandler)
  const disposeCatalog = registerRoute(ctx, CATALOG_ROUTE, catalogHandler)
  return () => {
    dispose()
    disposeEngine()
    disposeCatalog()
  }
}
