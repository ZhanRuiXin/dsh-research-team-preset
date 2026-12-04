import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const source = fs.readFileSync(path.join(here, '..', 'panel', 'client.js'), 'utf8')
const chunk = fs.readFileSync(path.join(here, '..', 'panel', 'client.archflow.js'), 'utf8')

/* The panel ships as one prebuilt module, so Section is not exported. Slice the
 * function out of the real source and run it with a minimal createElement: the
 * assertions then cover the shipped code, not a copy of it. */
function sectionFactory() {
  const start = source.indexOf('function Section(props) {')
  assert.notEqual(start, -1, 'Section is missing from panel/client.js')
  const end = source.indexOf('\n    function ', start + 10)
  assert.notEqual(end, -1, 'cannot find where Section ends')
  const body = source.slice(start, end)
  const h = (type, props, ...children) => ({
    type,
    props: props || {},
    children: children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false)
  })
  const t = (text) => text
  return new Function('h', 't', `${body}\nreturn Section`)(h, t)
}

const chevronOf = (head) => head.children.find((child) => child.type === 'svg')

test('a collapsible section hides its body and toggles from its head', () => {
  const Section = sectionFactory()
  let toggled = 0
  const body = { type: 'div', props: { className: 'rows' }, children: [] }
  const expanded = Section({ title: '工作项', onToggle: () => { toggled += 1 }, collapsed: false, children: body })
  assert.equal(expanded.type, 'section')
  assert.equal(expanded.children.length, 2)
  const head = expanded.children[0]
  assert.equal(head.props.role, 'button')
  assert.equal(head.props['aria-expanded'], 'true')
  assert.equal(head.props.title, '收起')
  assert.equal(head.props.className, 'rtp-sechead is-foldable')
  const chevron = chevronOf(head)
  assert.ok(chevron, 'the head lost its chevron')
  assert.equal(chevron.props.className, 'rtp-secchev')
  const down = chevron.children[0].props.d
  assert.equal(expanded.children[1].children[0], body)
  head.props.onClick()
  assert.equal(toggled, 1)

  const collapsed = Section({ title: '工作项', onToggle: () => {}, collapsed: true, children: body })
  assert.equal(collapsed.children.length, 1)
  assert.equal(collapsed.children[0].props['aria-expanded'], 'false')
  assert.equal(collapsed.children[0].props.title, '展开')
  const closedChevron = chevronOf(collapsed.children[0])
  assert.equal(closedChevron.props.className, 'rtp-secchev is-collapsed')
  const right = closedChevron.children[0].props.d
  assert.notEqual(down, right, 'the open and closed heads draw the same chevron')
  /* Open points down, closed points right: no rotation trick, two real shapes. */
  assert.ok(down.indexOf('M2.5 4') === 0, `the open chevron is not a down arrow: ${down}`)
  assert.ok(right.indexOf('M4 2.5') === 0, `the closed chevron is not a right arrow: ${right}`)
})

test('a section without a toggle keeps its plain head and body', () => {
  const Section = sectionFactory()
  const body = { type: 'div', props: {}, children: [] }
  const plain = Section({ title: '团队', children: body })
  assert.equal(plain.children.length, 2)
  const head = plain.children[0]
  assert.equal(head.props.role, undefined)
  assert.equal(head.props.className, 'rtp-sechead')
  assert.equal(chevronOf(head), undefined)
  assert.equal(plain.children[1].children[0], body)
})

test('the head keeps its action controls out of the toggle', () => {
  const Section = sectionFactory()
  let toggled = 0
  const action = { type: 'button', props: { className: 'rtp-toggle' }, children: [] }
  const tree = Section({ title: '实验', onToggle: () => { toggled += 1 }, action, children: { type: 'div', props: {}, children: [] } })
  const wrapper = tree.children[0].children.find((child) => child.props.className === 'rtp-secacts')
  assert.ok(wrapper, 'the action is not wrapped')
  assert.equal(wrapper.children[0], action)
  let stopped = 0
  wrapper.props.onClick({ stopPropagation: () => { stopped += 1 } })
  assert.equal(stopped, 1)
  assert.equal(toggled, 0)
})

test('architecture, work items, experiments and literature are the collapsible sections', () => {
  for (const [title, name] of [['架构', 'arch'], ['工作项', 'cards'], ['实验', 'runs'], ['文献', 'literature']]) {
    const pattern = new RegExp(
      `title: t\\('${title}'\\),[\\s\\S]{0,140}?collapsed: folded\\.${name} === true,[\\s\\S]{0,90}?onToggle: \\(\\) => toggleSection\\('${name}'\\)`
    )
    assert.match(source, pattern, `${title} is not wired to a collapse toggle`)
  }
  assert.match(source, /const \[folded, setFolded\] = React\.useState\(readFolded\)/, 'the folded state is not restored from storage')
  assert.match(source, /store\.setItem\(FOLDED_KEY/, 'a toggle does not persist the folded state')
  assert.match(source, /window\.localStorage/, 'the folded state is not stored locally')
  assert.match(source, /op: 'fold'/, 'a toggle is not written to the host store')
  assert.match(source, /stored = state === null \? null : state\.folded/, 'the stored set is not adopted on load')
})

test('the list sections scroll inside their own taller boxes', () => {
  assert.match(source, /\.rtp-items,\.rtp-exp,\.rtp-lit\{[^}]*max-height:min\(520px,62vh\)/, 'the shared scroller lost its height')
  assert.match(source, /\.rtp-items,\.rtp-exp,\.rtp-lit\{[^}]*overflow-y:auto/, 'the shared scroller lost its overflow')
  assert.doesNotMatch(source, /max-height:320px/, 'an older, shorter cap is still in the stylesheet')
  assert.match(source, /className: 'rtp-lit'/, 'the literature list is not wrapped in the scroller')
})

test('selecting an architecture chip adds no width', () => {
  assert.doesNotMatch(source, /\.rtp-arch\.on::before/, 'a selection dot still takes flow width')
  assert.doesNotMatch(source, /\.rtp-arch\.on\{[^}]*font-weight/, 'selected text still changes weight and width')
  assert.match(source, /\.rtp-architem\.on\{[^}]*border-color/, 'the selected chip lost its border cue')
  assert.match(source, /\.rtp-architem\.on\{[^}]*background/, 'the selected chip lost its background cue')
})

test('architecture groups keep their name in a left cell', () => {
  assert.match(source, /className: 'rtp-archgroups'/, 'groups are not stacked')
  assert.match(source, /className: 'rtp-archgroupname'/, 'the group name has no cell')
  assert.match(source, /className: 'rtp-archgroupchips'/, 'the group chips have no cell')
  assert.match(source, /grid-template-columns:minmax\(54px,88px\) minmax\(0,1fr\)/, 'the group is not a two-column card')
  assert.match(source, /\.rtp-archgroupname\{[^}]*align-self:stretch/, 'the left cell does not span the card height')
  assert.match(source, /className: 'rtp-archgroupname-text'/, 'the group name has no centered text node')
  assert.match(source, /\.rtp-archgroupname\{[^}]*align-items:center/, 'the group name is not vertically centered')
  assert.match(source, /\.rtp-archgroupname\{[^}]*justify-content:center/, 'the group name is not horizontally centered')
  assert.doesNotMatch(source, /showArchGroupNames/, 'the group name is still conditional')
})

test('a work item architecture link opens the architecture section', () => {
  assert.match(source, /const openLinkedArch = React\.useCallback/, 'the link has no opener')
  assert.match(source, /id: 'rtp-arch-section'/, 'the architecture section has no scroll target')
  assert.match(source, /entry\.architectures/, 'work items do not read their architecture links')
  assert.match(source, /openLinkedArch\(item\.id\)/, 'the association chip is not wired to the opener')
  assert.match(source, /scrollIntoView/, 'the opener does not reveal the card')
})

test('architecture nodes label their kind and suppress the native title', () => {
  assert.match(chunk, /rtp-flow-titlekind/, 'the node has no kind badge')
  assert.ok(!chunk.includes('title: [data.label'), 'the node still sets a native title tooltip')
  assert.match(source, /rtp-tipbadges/, 'the hover card has no badge row')
  assert.match(source, /hover\.badges/, 'the hover card does not render its badges')
})

test('dragging the architecture canvas hides the node hover card', () => {
  assert.match(chunk, /onMoveStart: hideHover/, 'panning does not dismiss the hover card')
  assert.match(chunk, /onMoveEnd: allowHover/, 'the hover guard is not released after panning')
  assert.match(chunk, /suppressHoverRef/, 'hover can reappear while the canvas is moving')
  assert.match(source, /onNodeHoverEnd: closeTip/, 'the canvas has no close callback')
})

test('work items and experiments carry an @ reference button', () => {
  assert.match(source, /function referenceOfItem\(entry\) \{\s*return tf\('@工作项 #\{id\}「\{title\}」'/, 'the work-item reference text is missing')
  assert.match(source, /function referenceOfRun\(entry\) \{\s*return tf\('@实验 \{name\}'/, 'the experiment reference text is missing')
  assert.match(source, /className: 'rtp-at'/, 'the reference button is not styled as an @ badge')
  assert.match(source, /atButton\('ref', referenceOfItem\(entry\)\)/, 'the work-item row has no reference button')
  assert.match(source, /atButton\('ref', referenceOfRun\(entry\)\)/, 'the experiment row has no reference button')
  assert.match(source, /\.rtp-at\{[^}]*border-radius:999px/, 'the @ button is not round')
  assert.match(source, /insertReference\(text\)/, 'the @ button does not insert the reference')
})

test('each literature category folds on its own and remembers the open set', () => {
  assert.match(source, /const LIT_OPEN_KEY = 'dsh-research-team-panel:lit-open-v1'/, 'the open categories are not stored locally')
  assert.match(source, /const \[litOpen, setLitOpen\] = React\.useState\(readLitOpen\)/, 'the open categories are not restored')
  assert.match(source, /const open = litOpen\[category\.id\] === true/, 'the category header is not bound to its open state')
  assert.match(source, /className: 'rtp-litcat'[\s\S]{0,260}?'aria-expanded': open \? 'true' : 'false'/, 'the category header is not a fold control')
  assert.match(source, /onClick: \(\) => toggleLiterature\(category\.id\)/, 'the category header does not toggle its own card')
  assert.match(source, /open === false\s*\? null/, 'a folded category still draws its entries')
  assert.match(source, /postPanelUi\(sessionId, folded, next\)/, 'a category toggle is not written to the host store')
  assert.match(source, /body: JSON\.stringify\(\{ op: 'fold', folded, literatureOpen, sessionId \}\)/, 'the host patch does not carry the open categories')
  assert.match(source, /stored = state === null \? null : state\.literatureOpen/, 'the host open set is not adopted on load')
  assert.match(source, /\.rtp-litcat\{[^}]*display:flex[^}]*cursor:pointer/, 'the category header lost its foldable layout')
})

test('each literature category is wrapped as a parent card', () => {
  assert.match(source, /className: 'rtp-lititems'/, 'the category entries are not wrapped in a card body')
  assert.match(source, /\.rtp-litgroup\{[^}]*border:\.5px solid var\(--dsw-alias-border-l1\)/, 'the category card lost its border')
  assert.match(source, /\.rtp-litgroup\{[^}]*border-radius:10px/, 'the category card lost its radius')
  assert.match(source, /\.rtp-litgroup \.rtp-row\{[^}]*background:var\(--dsw-alias-bg-layer-2\)/, 'the entries do not nest inside the category card')
})

test('every section is drawn as a bordered card', () => {
  assert.match(source, /\.rtp-section\{[^}]*border:1px solid var\(--dsw-alias-border-l2\)/, 'the sections lost their border')
  assert.match(source, /\.rtp-section\{[^}]*border-radius:12px/, 'the sections lost their radius')
})

test('the host keeps the folded set under ~/.dsh and reads it back', async () => {
  const { readPanelUi, writePanelUi, buildPanelState } = await import('../plugin/index.js')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-fold-'))
  const file = path.join(root, 'panel-ui.json')
  assert.deepEqual(readPanelUi({ file }).folded, {}, 'a missing file must read as nothing folded')

  writePanelUi({ folded: { arch: true, runs: true, nonsense: true } }, { file })
  assert.deepEqual(readPanelUi({ file }).folded, { arch: true, runs: true }, 'only the known sections are kept')
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { folded: { arch: true, runs: true } })

  writePanelUi({ folded: { arch: true } }, { file })
  assert.deepEqual(readPanelUi({ file }).folded, { arch: true }, 'an unfolded section is dropped, not merged')

  writePanelUi({ folded: {} }, { file })
  assert.deepEqual(readPanelUi({ file }).folded, {}, 'unfolding everything clears the file')

  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-foldproj-'))
  assert.deepEqual(buildPanelState(project, { uiFile: file }).folded, {}, 'the panel state reports the stored set')
})

test('the host remembers which literature categories are open', async () => {
  const { readPanelUi, writePanelUi, buildPanelState } = await import('../plugin/index.js')
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-litopen-'))
  const file = path.join(root, 'panel-ui.json')
  writePanelUi({ folded: {}, literatureOpen: { papers: true, notes: true } }, { file })
  assert.deepEqual(readPanelUi({ file }).literatureOpen, { papers: true, notes: true })
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { folded: {}, literatureOpen: { papers: true, notes: true } })

  /* A section fold patch must not clear the category state. */
  writePanelUi({ folded: { literature: true } }, { file })
  assert.deepEqual(readPanelUi({ file }).literatureOpen, { papers: true, notes: true })
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { folded: { literature: true }, literatureOpen: { papers: true, notes: true } })

  /* Bad ids and false flags are dropped; empty means "everything folded". */
  writePanelUi({ literatureOpen: { papers: true, empty: false, ['x'.repeat(61)]: true, ['__proto__']: true } }, { file })
  assert.deepEqual(readPanelUi({ file }).literatureOpen, { papers: true })

  writePanelUi({ literatureOpen: {} }, { file })
  assert.deepEqual(readPanelUi({ file }).literatureOpen, {})
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { folded: { literature: true } })

  const project = fs.mkdtempSync(path.join(os.tmpdir(), 'rtp-litopenproj-'))
  writePanelUi({ literatureOpen: { papers: true } }, { file })
  assert.deepEqual(buildPanelState(project, { uiFile: file }).literatureOpen, { papers: true })
})

test('the architecture canvas ignores tooltip-only renders', () => {
  /* The hover card lives in the panel root. Its state updates must not reach
     React Flow: a fresh nodes array made the hovered node remount, which
     fired mouseleave and re-opened the same card in a loop. */
  assert.match(source, /const ArchitectureCanvas = React\.memo\(function ArchitectureCanvas/)
  assert.match(source, /const openTip = React\.useCallback/)
  assert.match(source, /onNodeHover: openTip/)
  assert.match(source, /onNodeHoverEnd: closeTip/)
})
