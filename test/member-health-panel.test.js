import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { setLocale, t, tf } from '../panel/i18n.js'

// Render the shipped team section with a minimal element factory, without a host.
const source = fs.readFileSync(new URL('../panel/client.js', import.meta.url), 'utf8')
function block(start, end) {
  const from = source.indexOf(start)
  const to = source.indexOf(end, from)
  assert.ok(from >= 0 && to > from, `Missing ${start}`)
  return source.slice(from, to)
}
const render = new Function('team', 'h', 't', 'tf', 'openTip', `
  const Section = 'section', folded = {}
  const statusLabel = value => value, formatSince = () => '2h'
  ${block('const MEMBER_LABELS =', 'function formatElapsed(')}
  ${block('const teamPill =', 'const openTip =')}
  ${block('const teamSection =', 'const archHeightOf =')}
  return teamSection.children[0].children[0]
`)
function row(health, locale = 'zh', member = {}) {
  setLocale(locale)
  let tip
  const h = (type, props, ...children) => ({ type, props, children: children.flat().filter(Boolean) })
  const node = render([{ name: 'runner', status: 'inactive', health, ...member }], h, t, tf, (_, lines) => { tip = lines })
  node.props.onMouseEnter({})
  const text = el => typeof el === 'string' ? el : el.children.map(text).join(' ')
  return { visible: text(node), label: node.props['aria-label'], tip: tip.join(' '), tree: JSON.stringify(node) }
}

test('team cards and accessible descriptions omit all reset grades', () => {
  for (const [level, zh, en] of [['keep', '继续沿用', 'Keep'], ['review', '人工复核', 'Review'], ['reset', '建议重置', 'Reset recommended'], ['hold', '禁止重置', 'Do not reset']]) {
    for (const [locale, expected] of [['zh', zh], ['en', en]]) {
      const result = row({ level, reasons: [] }, locale)
      assert.deepEqual(result, row(undefined, locale), expected)
      assert.ok(result.tip.includes(locale === 'zh' ? '空闲' : 'Idle'))
      assert.doesNotMatch(result.tree, /button|压缩|Compactions|undefined/)
    }
  }
})

test('member tips lead with the task and omit management counters from older hosts', () => {
  const health = {runningRuns:0,queuedRuns:0,activeItems:2,compactions:0,failures:3,lastOutput:'run-42'}
  const item = {id:'long-internal-id',title:'Test uint8',status:'todo',updated:'today',next:'Compare seeds'}
  const member = {item,model:'deepseek-flash',effort:'max'}
  for (const locale of ['zh','en']) assert.deepEqual(row(health,locale,member),row(undefined,locale,member))
  const zh = row(health,'zh',member)
  assert.match(zh.tip,/空闲 上次任务：Test uint8 状态：todo.*2h.*下一步：Compare seeds.*模型：deepseek-flash（max）/)
  assert.doesNotMatch(zh.tip,/long-internal-id/)
  assert.match(row(health,'en',{...member,status:'running'}).tip,/Current task: Test uint8.*Next: Compare seeds/)
  assert.match(row(undefined,'zh',{item:{...item,title:''}}).tip,/#long-internal-id/)
})

test('old and unsupported snapshots do not invent a recommendation', () => {
  const original = row(undefined)
  assert.equal(original.visible.trim(), 'r runner')
  for (const value of [null, {}, { level: 'constructor' }, { level: 'future' }]) {
    assert.deepEqual(row(value), original)
  }
})
