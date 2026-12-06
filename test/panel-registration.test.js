import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '..', 'panel', 'client.js'), 'utf8')

/* `panel/client.js` is one prebuilt classic module for the browser loader, so the
 * test reuses the shipped file through that loader's shape instead of copying
 * apply(): the assertions then cover the code that actually ships. */
function loadPanel() {
  let loaded
  const windowStub = {
    __ModuleLoader__: {
      load(spec) {
        loaded = spec
        return spec
      }
    }
  }
  const React = {
    createElement: (type, props, ...children) => ({ type, props: props || {}, children }),
    Component: class Component {
      constructor(props) {
        this.props = props || {}
      }
    },
    Fragment: '#fragment',
    memo: (component) => component
  }
  const requireStub = (id) => {
    if (id === 'react') return React
    throw new Error(`the panel bundle required unexpected module "${id}"`)
  }
  new Function('window', 'require', 'console', source)(windowStub, requireStub, console)
  assert.ok(loaded && typeof loaded.factory === 'function', 'the bundle did not register a factory')
  return loaded.factory(requireStub)
}

/* A registry faithful to the shipped contract: one id per registration, and a
 * disposer that gives the id back. A duplicate id throws, as the real one does. */
function fakeRegistry() {
  const definitions = []
  const ids = new Set()
  return {
    definitions,
    ids,
    register(definition) {
      if (ids.has(definition.id)) throw new Error(`tab type id "${definition.id}" is already registered`)
      ids.add(definition.id)
      definitions.push(definition)
      return () => { ids.delete(definition.id) }
    }
  }
}

function fakeBetterSidebar() {
  const tabs = []
  return {
    tabs,
    registerTab(descriptor) {
      tabs.push(descriptor)
      return () => {}
    }
  }
}

/* The part of the cordis client context apply() touches, including the deferred
 * `inject` that fires when a service appears after the module applied. */
function fakeContext() {
  const services = new Map()
  const waiting = []
  const disposers = []
  const slots = []
  const ctx = {
    get(name) {
      return services.get(name)
    },
    inject(deps, callback) {
      const run = () => {
        if (!deps.every((dep) => services.has(dep))) return false
        const inner = { get: (name) => services.get(name) }
        for (const dep of deps) inner[dep] = services.get(dep)
        callback(inner)
        return true
      }
      if (!run()) waiting.push(run)
      return () => {
        const index = waiting.indexOf(run)
        if (index >= 0) waiting.splice(index, 1)
      }
    },
    effect(fn) {
      const out = fn()
      if (typeof out === 'function') disposers.push(out)
      return () => {}
    },
    slots: {
      inject(key, callback) {
        return callback()
      },
      register(declaration, contribution) {
        slots.push({ declaration, contribution })
        return () => {}
      }
    }
  }
  return {
    ctx,
    slots,
    provide(name, value) {
      services.set(name, value)
      for (let index = waiting.length - 1; index >= 0; index -= 1) {
        if (waiting[index]()) waiting.splice(index, 1)
      }
    },
    dispose() {
      for (const dispose of disposers.splice(0)) dispose()
    }
  }
}

const slotsOf = (harness, name) => harness.slots.filter((entry) => entry.declaration.name === name)

test('the native sidebar gets a tab type keyed like the cells it dispatches', () => {
  const module = loadPanel()
  const harness = fakeContext()
  const registry = fakeRegistry()
  harness.provide('sidebarRightTabs', registry)

  module.apply(harness.ctx)

  const bodies = slotsOf(harness, 'sidebar.right.pane.tab')
  const titles = slotsOf(harness, 'sidebar.right.pane.tab.title')
  assert.equal(bodies.length, 1, 'the pane body is missing')
  assert.equal(titles.length, 1, 'the pane title is missing')
  assert.equal(bodies[0].declaration.key, 'research-team#panel')
  assert.equal(titles[0].declaration.key, bodies[0].declaration.key)

  assert.equal(registry.definitions.length, 1, 'the native tab type was never registered')
  const definition = registry.definitions[0]
  assert.equal(definition.id, bodies[0].declaration.key, 'the type id is not the key its body registers under')
  assert.equal(typeof definition.kind, 'string')
  assert.ok(definition.kind.length > 0)
  assert.equal(typeof definition.title, 'function')
  assert.ok(definition.title('').length > 0)

  assert.equal(definition.guide.length, 1, 'the guide page has no entry for the panel')
  const entry = definition.guide[0]
  assert.ok(entry.id.length > 0)
  assert.equal(typeof entry.order, 'number')
  assert.equal(typeof entry.title, 'function')
  assert.equal(typeof entry.description, 'function')
  assert.equal(typeof entry.icon, 'function')
  assert.ok(entry.title().length > 0)
  assert.ok(entry.description().length > 0)

  harness.dispose()
  assert.equal(registry.ids.size, 0, 'the type outlived the plugin that registered it')
})

test('the right sidebar may mount after the panel and still gets the type', () => {
  const module = loadPanel()
  const harness = fakeContext()
  module.apply(harness.ctx)

  /* A cold start: the panel applies before the shipped right-sidebar module. */
  const registry = fakeRegistry()
  harness.provide('sidebarRightTabs', registry)
  assert.equal(registry.definitions.length, 1, 'a late registry never received the tab type')
})

test('a host without the right sidebar still carries the pane cells', () => {
  const module = loadPanel()
  const harness = fakeContext()
  assert.doesNotThrow(() => module.apply(harness.ctx))
  assert.equal(slotsOf(harness, 'sidebar.right.pane.tab').length, 1)
  assert.equal(slotsOf(harness, 'sidebar.right.pane.tab.title').length, 1)
})

test('better-sidebar keeps its chip while the native type is registered too', () => {
  const module = loadPanel()
  const harness = fakeContext()
  const registry = fakeRegistry()
  const betterSidebar = fakeBetterSidebar()
  harness.provide('sidebarRightTabs', registry)
  harness.provide('betterSidebar', betterSidebar)

  assert.doesNotThrow(() => module.apply(harness.ctx))
  assert.equal(betterSidebar.tabs.length, 1, 'better-sidebar lost its tab')
  assert.equal(betterSidebar.tabs[0].id, 'research-team:panel')
  assert.equal(registry.definitions.length, 1, 'the native type was skipped when better-sidebar was present')
})

test('a rejected registry registration never takes the panel down', () => {
  const module = loadPanel()
  const harness = fakeContext()
  const registry = {
    register() { throw new Error('wiring conflict') }
  }
  const betterSidebar = fakeBetterSidebar()
  harness.provide('sidebarRightTabs', registry)
  harness.provide('betterSidebar', betterSidebar)

  const warnings = []
  const originalWarn = console.warn
  console.warn = (...args) => { warnings.push(args) }
  try {
    assert.doesNotThrow(() => module.apply(harness.ctx))
  } finally {
    console.warn = originalWarn
  }
  assert.equal(betterSidebar.tabs.length, 1, 'the rejected registry dragged the better-sidebar tab down with it')
  assert.equal(warnings.length, 1, 'a registry is warned about once per attempt, not once per acquisition path')
})
