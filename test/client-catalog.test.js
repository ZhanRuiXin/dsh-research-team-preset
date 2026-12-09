import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The Plugins-page client half is a prebuilt `window.__ModuleLoader__` module
// whose only runtime dependency is React. It used to read the model catalog
// from `ctx.remote.session.modelCatalog()`, which no DSH 0.2.3 client provides,
// so the page could only ever show 模型目录加载失败. The shipped bundle is
// evaluated here with a fake loader and fake context, so a wrong namespace or
// method name fails the check list instead of a browser page.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))

const reactStub = {
  createElement: (type, props, ...children) => ({ type, props: props ?? {}, children }),
  Component: class {
    constructor(props) {
      this.props = props
    }
  },
  useState: (value) => [value, () => {}],
  useEffect: () => undefined
}

function loadClient() {
  const source = fs.readFileSync(path.join(root, 'client/index.js'), 'utf8')
  let definition
  new Function('window', source)({ __ModuleLoader__: { load: (value) => { definition = value } } })
  assert.equal(definition?.id, 'dsh-research-team-preset', 'the client module keeps its package id')
  assert.equal(typeof definition.factory, 'function', 'the client module exposes a lazy factory')
  return definition.factory((id) => {
    assert.equal(id, 'react', `the client requires only React, not ${id}`)
    return reactStub
  })
}

/**
 * Apply the client half against a fake context and return the catalog loader it
 * passed to the settings page.
 * @param client - the evaluated client module.
 * @param remote - the fake `ctx.remote` namespaces.
 * @returns the `loadCatalog` prop the settings page receives.
 */
function mount(client, remote) {
  let component
  let injected
  client.apply({
    get: () => undefined,
    effect: () => () => {},
    slots: {
      inject: (key, callback) => { injected = callback },
      register: (options, registered) => { component = registered }
    },
    remote
  })
  assert.equal(typeof injected, 'function', 'the client injects into plugins.row.config')
  injected()
  assert.equal(typeof component, 'function', 'the client registers the settings row')
  const element = component({ view: 'edit' })
  assert.ok(element?.children?.[0]?.props, 'the settings row renders the settings page')
  return { loadCatalog: element.children[0].props.loadCatalog, inject: client.inject }
}

test('the settings page reads the model catalog from the models namespace', async () => {
  const client = loadClient()
  const calls = []
  const { loadCatalog, inject } = mount(client, {
    models: {
      catalog: async () => {
        calls.push('models.catalog')
        return { ok: true, value: { groups: [] } }
      }
    },
    session: {
      modelCatalog: async () => {
        calls.push('session.modelCatalog')
        return { ok: true, value: { groups: [] } }
      }
    }
  })
  assert.deepEqual(inject, ['slots', 'remote', 'remote.models'], 'the client injects the models namespace, not the session namespace')
  // The old `session.modelCatalog` call is kept in the fake context: if the
  // bundle regresses to it, the recorded calls name the wrong method.
  const response = await loadCatalog()
  assert.deepEqual(calls, ['models.catalog'])
  assert.equal(response.ok, true)
})

test('a missing models namespace reports the unavailable message', async () => {
  const client = loadClient()
  const { loadCatalog } = mount(client, {})
  await assert.rejects(loadCatalog(), /模型目录服务不可用/)
})
