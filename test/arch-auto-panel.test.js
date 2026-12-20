import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { setLocale, t, tf } from '../panel/i18n.js'

const source = fs.readFileSync(new URL('../panel/client.js', import.meta.url), 'utf8')
function block(start, end) {
  const from = source.indexOf(start)
  const to = source.indexOf(end, from)
  assert.ok(from >= 0 && to > from, `Missing ${start}`)
  return source.slice(from, to)
}

// Exercise the shipped section's actions without mounting the canvas or calling the host.
const section = new Function('state', 'busy', 'h', 't', 'tf', 'postPanel', 'showArchivedArch', 'setShowArchivedArch', `
  const Section = 'section', folded = {}, selectedCard = '', selectedNodes = []
  const React = { useEffect: fn => fn() }
  const setSelectedCard = () => {}, setSelectedNodes = () => {}
  ${block('const architectures =', 'const worklog =')}
  ${block('const archLabel =', 'const teamOn =')}
  ${block('const archSection =', 'const isFinishedCard =')}
  return archSection
`)

function panel(state, locale = 'zh', busy = false) {
  setLocale(locale)
  const sent = []
  let expanded = false
  const h = (type, props, ...children) => ({ type, props, children: children.flat().filter(Boolean) })
  function controls() {
    const root = section(state, busy, h, t, tf, payload => sent.push(payload), expanded, value => { expanded = value })
    const walk = node => !node?.props ? [] : [node, ...node.children.flatMap(walk)]
    return [root.props.action, ...root.children].flatMap(walk).filter(node => ['button', 'input'].includes(node.type))
  }
  return { controls, sent }
}

test('auto-archive follows project snapshots and sends the opposite boolean without changing the snapshot', () => {
  for (const enabled of [true, false]) {
    const state = Object.freeze({ autoArchiveArchitectures: enabled })
    const { controls, sent } = panel(state)
    const toggle = controls().find(node => node.type === 'input')
    assert.equal(toggle?.props.checked, enabled)
    toggle.props.onChange({ target: { checked: !enabled } })
    assert.deepEqual(sent, [{ op: 'architecture-auto', enabled: !enabled }])
    assert.equal(controls().find(node => node.type === 'input').props.checked, enabled)
    assert.equal(panel(state, 'en', true).controls()[0].props.disabled, true)
  }
  for (const value of [undefined, null, 'false']) assert.deepEqual(panel({ autoArchiveArchitectures: value }).controls(), [])
})

test('archived cards start hidden, can be restored even with no active card, and can be hidden again', () => {
  const architectures = ['old', 'other'].map(id => ({ id, archived: true }))
  for (const [locale, label] of [['zh', '已归档 2'], ['en', 'Archived 2']]) {
    const { controls, sent } = panel({ architectures }, locale)
    assert.deepEqual(controls().map(node => node.children[0]), [label])
    controls()[0].props.onClick()
    assert.equal(controls().length, 3)
    assert.match(controls()[2].props['aria-label'], /other/)
    controls()[2].props.onClick()
    assert.deepEqual(sent, [{ op: 'archive', id: 'other', archived: false }])
    controls()[0].props.onClick()
    assert.equal(controls().length, 1)
  }
})

test('a rejected restore keeps the current card and its node selection', async () => {
  const archive = new Function('postPanel', 'setSelectedCard', 'setSelectedNodes', 'tf', `
    ${block('const archLabel =', 'const archGroups =')}
    return archiveCard
  `)
  for (const ok of [false, true]) {
    const changes = []
    const record = value => changes.push(value)
    await archive(async () => ok, record, record, tf)({ id: 'older' }, false)
    assert.deepEqual(changes, ok ? ['older', []] : [])
  }
})

test('a snapshot archiving the selected card clears stale node references and selects only active cards', () => {
  const reconcile = new Function('state', 'selectedCard', 'setSelectedCard', 'setSelectedNodes', 'React', `
    const showArchivedArch = false
    ${block('const architectures =', 'const worklog =')}
  `)
  const changes = []
  const record = value => changes.push(value)
  const state = { architectures: [{ id: 'old', archived: true }, { id: 'current' }] }
  reconcile(state, 'current', record, record, { useEffect: fn => fn() })
  assert.deepEqual(changes, [])
  reconcile(state, 'old', record, record, { useEffect: fn => fn() })
  assert.deepEqual(changes, ['current', []])
})
