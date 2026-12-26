import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

import { MESSAGES } from '../panel/i18n.js'

/*
 * `panel/client.js` is a prebuilt classic module, so it cannot import
 * `panel/i18n.js`; its copy of the module sits between these two markers and is
 * regenerated with `node scripts/build-panel-i18n.mjs`. This test fails when the two
 * copies drift apart, before the browser ever sees the stale one.
 */
const BEGIN = '/* --- panel copy: generated from panel/i18n.js'
const END = '/* --- end panel copy --- */'

function loadCopy() {
  const source = fs
    .readFileSync(new URL('../panel/client.js', import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
  const from = source.indexOf(BEGIN)
  const to = source.indexOf(END)
  assert.ok(from > -1 && to > from, 'panel/client.js carries the generated i18n block')
  const body = source.slice(source.indexOf('\n', from) + 1, to)
  const factory = new Function(
    `${body}\nreturn { MESSAGES, normalizeLocale, setLocale, get, t, tf, subscribe }`
  )
  return factory()
}

const copy = loadCopy()

test('the panel bundle carries the i18n module verbatim', () => {
  assert.deepEqual(copy.MESSAGES, MESSAGES)
})

test('every Chinese key keeps an English translation', () => {
  const zh = Object.keys(MESSAGES.zh)
  const en = Object.keys(MESSAGES.en)
  assert.equal(zh.length, en.length)
  assert.deepEqual(zh.filter((key) => !(key in MESSAGES.en)), [])
  assert.deepEqual(en.filter((key) => !(key in MESSAGES.zh)), [])
  for (const key of zh) {
    assert.equal(MESSAGES.zh[key], key, `MESSAGES.zh is the identity table for "${key}"`)
    const value = MESSAGES.en[key]
    assert.ok(typeof value === 'string' && value.trim() !== '', `empty translation for "${key}"`)
    assert.ok(!/[\u3400-\u9fff]/.test(value), `Chinese left in English for "${key}": ${value}`)
    assert.notEqual(value, key, `untranslated entry for "${key}"`)
  }
})

test('t and tf translate only when the locale is English', () => {
  copy.setLocale('zh-CN')
  assert.equal(copy.get(), 'zh')
  assert.equal(copy.t('团队'), '团队')
  assert.equal(copy.tf('已进行 {elapsed}', { elapsed: '3 小时' }), '已进行 3 小时')

  copy.setLocale('en')
  assert.equal(copy.get(), 'en')
  assert.equal(copy.t('团队'), 'Team')
  assert.equal(copy.t('引用'), 'Cite')
  assert.equal(copy.t('引用', 'Quote'), 'Quote')
  assert.equal(copy.t('not in the table'), 'not in the table')
  assert.equal(copy.tf('已进行 {elapsed}', { elapsed: '3 h' }), 'Running for 3 h')
  assert.equal(copy.tf('已选择 {count} 个节点', { count: 2 }), 'Nodes selected: 2')
  assert.equal(copy.tf('一个 {missing} 占位符', {}), '一个 {missing} 占位符')
})

test('normalizeLocale keeps Chinese variants and maps the rest to English', () => {
  assert.equal(copy.normalizeLocale(undefined), 'zh')
  assert.equal(copy.normalizeLocale(''), 'zh')
  assert.equal(copy.normalizeLocale('zh'), 'zh')
  assert.equal(copy.normalizeLocale('zh-TW'), 'zh')
  assert.equal(copy.normalizeLocale('zh-CN'), 'zh')
  assert.equal(copy.normalizeLocale('en'), 'en')
  assert.equal(copy.normalizeLocale('en-US'), 'en')
  assert.equal(copy.normalizeLocale('ja'), 'en')
})

test('subscribers fire once per real locale change', () => {
  copy.setLocale('zh')
  let calls = 0
  const unsubscribe = copy.subscribe(() => { calls += 1 })
  copy.setLocale('zh-TW')
  assert.equal(calls, 0, 'a Chinese variant is not a change')
  copy.setLocale('en')
  assert.equal(calls, 1)
  copy.setLocale('en-US')
  assert.equal(calls, 1, 'another English variant is not a change')
  copy.setLocale('zh')
  assert.equal(calls, 2)
  unsubscribe()
  copy.setLocale('en')
  assert.equal(calls, 2, 'unsubscribed listeners stay quiet')
})

/* A call site whose key is missing from the table renders Chinese everywhere.
   The dictionaries are checked for symmetry above; these checks cover the other
   direction, that every key a bundle asks for exists at all. */
function literals(source) {
  const found = new Set()
  for (const match of source.matchAll(/\bt(?:f)?\(\s*'((?:[^'\\\n]|\\.)*)'/g)) found.add(match[1])
  return found
}

test('every panel key a t() call uses exists in the dictionary', () => {
  const source = fs.readFileSync(new URL('../panel/client.js', import.meta.url), 'utf8')
  const missing = [...literals(source)].filter((key) => !(key in MESSAGES.zh))
  assert.deepEqual(missing, [], `panel/client.js asks for unknown keys: ${missing.join(', ')}`)
})

test('every settings key a t() call uses exists in the dictionary', () => {
  const source = fs.readFileSync(new URL('../client/index.js', import.meta.url), 'utf8')
  const from = source.indexOf('const MESSAGES_EN = {')
  const to = source.indexOf('\n    }\n', from)
  assert.ok(from > -1 && to > from, 'client/index.js carries MESSAGES_EN')
  const table = source.slice(from, to)
  const keys = new Set([...table.matchAll(/^\s*'((?:[^'\\]|\\.)*)':/gm)].map((match) => match[1]))
  const missing = [...literals(source)].filter((key) => !keys.has(key))
  assert.deepEqual(missing, [], `client/index.js asks for unknown keys: ${missing.join(', ')}`)
})

test('an unknown settings failure keeps a translated frame', () => {
  /* A body that fails JSON parsing carries no stable code. The formatter used
     to run with no frame and pass undefined to tf(), which threw while the page
     was already reporting the failure. */
  const source = fs.readFileSync(new URL('../client/index.js', import.meta.url), 'utf8')
  assert.match(source, /function settingsErrorText\(data, fallback, frame = '保存设置失败：\{message\}'\)/, 'the fallback frame is not the default argument')
  assert.match(source, /settingsErrorText\(data, data\.error \|\| `HTTP \$\{response\.status\}`, '保存设置失败：\{message\}'\)/, 'the save path still calls the formatter without a frame')
})

function loadSettingsHelpers() {
  const source = fs
    .readFileSync(new URL('../client/index.js', import.meta.url), 'utf8')
    .replace(/\r\n/g, '\n')
  const from = source.indexOf('const MESSAGES_EN = {')
  const to = source.indexOf('function validateProfiles(profiles) {', from)
  assert.ok(from > -1 && to > from, 'client/index.js carries the settings helpers')
  const body = source.slice(from, to).replace(/^ {4}/gm, '')
  return new Function(
    `${body}\nreturn { setLocale, canonicalProfileName, localizeProfileName, nextProfileName, normalizeSettingsPayload }`
  )()
}

const settings = loadSettingsHelpers()

test('generated profile names have one canonical stored form and a localized display form', () => {
  assert.equal(settings.canonicalProfileName('默认配置'), 'Default profile')
  assert.equal(settings.canonicalProfileName('配置 3'), 'Profile 3')
  assert.equal(settings.canonicalProfileName('Profile 3'), 'Profile 3')
  assert.equal(settings.canonicalProfileName('My lab'), 'My lab')

  settings.setLocale('zh-TW')
  assert.equal(settings.localizeProfileName('Default profile'), '默认配置')
  assert.equal(settings.localizeProfileName('Profile 3'), '配置 3')
  assert.equal(settings.localizeProfileName('My lab'), 'My lab')

  settings.setLocale('en')
  assert.equal(settings.localizeProfileName('Default profile'), 'Default profile')
  assert.equal(settings.localizeProfileName('Profile 3'), 'Profile 3')
  assert.equal(settings.localizeProfileName('默认配置'), 'Default profile')
  assert.equal(settings.localizeProfileName('配置 3'), 'Profile 3')
})

test('settings payloads normalize old generated names and avoid collisions for new ones', () => {
  const payload = settings.normalizeSettingsPayload({
    activeProfileId: 'p-two',
    profiles: [
      { id: 'default', name: '默认配置', roles: {} },
      { id: 'p-two', name: '配置 2', roles: {} },
      { id: 'p-three', name: '', roles: {} }
    ]
  })
  assert.deepEqual(payload.profiles.map((profile) => profile.name), ['Default profile', 'Profile 2', 'Profile 3'])
  assert.equal(payload.activeProfileId, 'p-two')

  const empty = settings.normalizeSettingsPayload({ profiles: [] })
  assert.equal(empty.profiles.length, 1)
  assert.equal(empty.profiles[0].name, 'Default profile')

  assert.equal(settings.nextProfileName([{ name: 'Default profile' }, { name: '配置 3' }]), 'Profile 4')
  assert.equal(settings.nextProfileName([{ name: 'My lab' }]), 'Profile 2')
})
