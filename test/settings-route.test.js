/**
 * The settings row mounts once per process in the normal case, but the host can
 * re-apply the bundle on a profile reload or a hot reload. The second mount must
 * reuse the live route instead of failing the row with a duplicate-route error.
 */

import assert from 'node:assert/strict'
import test from 'node:test'
import os from 'node:os'
import path from 'node:path'

process.env.DSH_HOME = path.join(os.tmpdir(), `research-team-settings-${process.pid}`)

const { apply, normalizeSettings } = await import('../settings/index.js')
const { getSettings } = await import('../plugin/settings-store.js')

const ROUTE = '/api/dsh-research-team-settings'

function context(register) {
  return { webServer: { register } }
}

test('the settings row registers its exact route once', () => {
  const seen = []
  const dispose = apply(context((route) => {
    seen.push(route)
    return () => {}
  }))
  assert.equal(seen.length, 1)
  assert.equal(seen[0].kind, 'exact')
  assert.equal(seen[0].path, ROUTE)
  assert.equal(typeof seen[0].handler, 'function')
  dispose()
})

test('a repeated mount reuses the live route instead of failing the row', () => {
  const duplicate = () => {
    throw new Error(`webserver: duplicate exact route "${ROUTE}"`)
  }
  const dispose = apply(context(duplicate))
  assert.equal(typeof getSettings(), 'object')
  dispose()
})

test('an unrelated registration failure still surfaces', () => {
  const failing = () => {
    throw new Error('webserver: port already in use')
  }
  assert.throws(() => apply(context(failing)), /port already in use/)
})

test('legacy and generated profile names are stored in their canonical English form', () => {
  const fromLegacyFile = normalizeSettings({ roles: { advisor: { provider: 'p', model: 'm' } } })
  assert.equal(fromLegacyFile.profiles.length, 1)
  assert.equal(fromLegacyFile.profiles[0].name, 'Default profile')
  assert.deepEqual(fromLegacyFile.profiles[0].roles.advisor, { provider: 'p', model: 'm', reasoningEffort: '' })

  const fromSavedFile = normalizeSettings({
    version: 2,
    activeProfileId: 'p-two',
    profiles: [
      { id: 'p-one', name: '默认配置', roles: {} },
      { id: 'p-two', name: '配置 7', roles: {} },
      { id: 'p-three', name: '配置 2', roles: {} }
    ]
  })
  assert.deepEqual(fromSavedFile.profiles.map((profile) => profile.name), ['Default profile', 'Profile 7', 'Profile 2'])
  assert.equal(fromSavedFile.activeProfileId, 'p-two')
})

test('a missing generated name becomes Profile N and later generated names do not collide', () => {
  const settings = normalizeSettings({
    version: 2,
    profiles: [
      { id: 'p-one', name: '', roles: {} },
      { id: 'p-two', name: 'Profile 1', roles: {} },
      { id: 'p-three', name: '  配置 1  ', roles: {} },
      { id: 'p-four', name: 'My own profile', roles: {} }
    ]
  })
  assert.deepEqual(settings.profiles.map((profile) => profile.name), ['Profile 1', 'Profile 1 (2)', 'Profile 1 (3)', 'My own profile'])
})
