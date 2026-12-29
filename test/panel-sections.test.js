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

test('a fixed-height section carries its fixed class only while open', () => {
  const Section = sectionFactory()
  const body = { type: 'div', props: {}, children: [] }
  const open = Section({ title: '工作项', fixedHeight: true, onToggle: () => {}, children: body })
  assert.equal(open.props.className, 'rtp-section rtp-fixed')
  const closed = Section({ title: '工作项', fixedHeight: true, onToggle: () => {}, collapsed: true, children: body })
  assert.equal(closed.props.className, 'rtp-section')
  const ordinary = Section({ title: '团队', children: body })
  assert.equal(ordinary.props.className, 'rtp-section')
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

test('team, architecture, work items, experiments, literature and recent activity are the collapsible sections', () => {
  for (const [title, name] of [['团队', 'team'], ['架构', 'arch'], ['工作项', 'cards'], ['实验', 'runs'], ['文献', 'literature'], ['最近动态', 'activity']]) {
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

test('work items and experiments split into two columns only on a wide sidebar', () => {
  assert.match(source, /container-name:rtp;container-type:inline-size/, 'the panel is not a query container')
  assert.match(source, /\.rtp-duo\{[^}]*display:grid[^}]*grid-template-columns:minmax\(0,1fr\)/, 'the pair does not stack by default')
  assert.match(source, /\.rtp-duo>\.rtp-section\{[^}]*margin:0/, 'the stacked pair kept the old double margin')
  assert.match(source, /@container rtp \(min-width:720px\)\{[\s\S]*?\.rtp-duo\.is-pair\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'a wide pane does not split into two columns')
  assert.match(source, /className: 'rtp-secbody'/, 'the section body has no class for the paired layout')
  assert.match(source, /const duoOpen = folded\.cards !== true && folded\.runs !== true/, 'a folded card can still enter the pair')
  assert.match(source, /className: duoOpen \? 'rtp-duo is-pair' : 'rtp-duo'/, 'the pair class ignores the folded state')
  assert.match(source, /\[cardsSection, runsSection\]/, 'work items and experiments are not inside the pair wrapper')
  assert.match(source, /\[teamSection, archSection, cardsAndRuns, bottomPair\]/, 'the bottom pair wrapper is not between architecture and literature')
})

test('the four main cards keep a fixed 520px height while open at every width', () => {
  assert.match(source, /\.rtp-section\.rtp-fixed\{[^}]*display:flex[^}]*flex-direction:column[^}]*height:520px/, 'the fixed card height rule is missing')
  assert.match(source, /\.rtp-section\.rtp-fixed \.rtp-secbody\{[^}]*flex:1 1 auto[^}]*min-height:0/, 'the fixed card body cannot fill its height')
  assert.match(source, /\.rtp-section\.rtp-fixed \.rtp-secbody>\.rtp-items,\.rtp-section\.rtp-fixed \.rtp-secbody>\.rtp-exp,\.rtp-section\.rtp-fixed \.rtp-secbody>\.rtp-lit\{[^}]*max-height:none/, 'a fixed card list kept its old cap')
  for (const [name, title] of [['cards', '工作项'], ['runs', '实验'], ['literature', '文献'], ['activity', '最近动态']]) {
    const pattern = new RegExp(
      `const ${name}Section = h\\(Section, \\{[\\s\\S]{0,140}?fixedHeight: true,[\\s\\S]{0,140}?title: t\\('${title}'\\)`
    )
    assert.match(source, pattern, `${title} is not marked fixedHeight`)
  }
  for (const name of ['team', 'arch']) {
    const start = source.indexOf(`const ${name}Section = h(Section, {`)
    assert.notEqual(start, -1, `${name} section is missing`)
    const block = source.slice(start, start + 1000)
    assert.doesNotMatch(block, /fixedHeight: true/, `${name} must keep its content height`)
  }
})

test('literature and recent activity share the bottom pair', () => {
  assert.match(source, /const bottomOpen = folded\.literature !== true && folded\.activity !== true/, 'a folded bottom section can still enter the pair')
  assert.match(source, /const bottomPair = h\('div', \{[\s\S]{0,140}?className: bottomOpen \? 'rtp-duo is-pair' : 'rtp-duo'/, 'the bottom pair class ignores the folded state')
  assert.match(source, /\[literatureSection, activitySection\]/, 'literature and activity are not inside the bottom pair wrapper')
  assert.match(source, /className: 'rtp-actlist rtp-items'/, 'recent activity is not wrapped in the shared scroller')
  assert.match(source, /Array\.isArray\(state\?\.activity\)/, 'the panel does not read the activity feed from state')
  assert.match(source, /activitySummary\(row\)/, 'activity summaries are not rendered through the formatter')
})

test('expanded work items scroll their children without shrinking rows or limiting their count', () => {
  assert.match(source, /\.rtp-subitems\{[^}]*max-height:min\(320px,40vh\)[^}]*overflow-y:auto/)
  assert.match(source, /\.rtp-subrow\{[^}]*flex:0 0 auto/)
  assert.match(source, /className: 'rtp-subitems'[^\n]*kids\.map\(/)
})

test('expanded experiments start with the four readiness chips', () => {
  assert.match(
    source,
    /function readinessChips\(entry\) \{[\s\S]{0,700}?\['代码', entry\.codeReady === true\][\s\S]{0,180}?\['配置', entry\.configReady === true\][\s\S]{0,180}?\['启动', entry\.launcherReady === true\][\s\S]{0,180}?\['复核', entry\.reviewReady === true\]/
  )
  assert.match(source, /key: 'x', className: 'rtp-itemextra rtp-rowextra' \}, \[\s*readinessChips\(entry\),/, 'readiness chips do not lead the expanded experiment details')
  assert.match(source, /className: ok \? 'rtp-ready is-ok' : 'rtp-ready'/, 'readiness chips lost their ready/unmet state class')
  assert.match(source, /\.rtp-ready-row\{[^}]*display:flex[^}]*flex-wrap:wrap/, 'the readiness chips do not wrap in a narrow panel')
  assert.match(source, /\.rtp-ready\.is-ok\{[^}]*state-success-primary/, 'a recorded readiness check is not toned green')
})

test('a list scroll box hands the leftover wheel to the panel', () => {
  /* These lists are scroll boxes nested in the panel's own scroller. contain
     stops the wheel at their first and last row and leaves it dead over the
     card, so the default chaining behaviour has to stay on both layers. */
  assert.doesNotMatch(source, /overscroll-behavior\s*:\s*contain/, 'the panel contains a scroll chain somewhere')
  assert.doesNotMatch(chunk, /overscroll-behavior\s*:\s*contain/, 'the architecture canvas contains the scroll chain')
  assert.match(source, /\.rtp-root\{[^}]*overflow-y:auto/, 'the panel is no longer the outer scroller')
  assert.match(source, /\.rtp-items,\.rtp-exp,\.rtp-lit\{[^}]*overflow-y:auto/, 'the lists no longer scroll on their own first')
})

test('the selection bar sits straight under the canvas', () => {
  /* The node rows only ever rendered for selected nodes, so they appeared
     exactly when a selection was made: between the canvas and the bar, with
     labels the canvas already draws. */
  assert.doesNotMatch(source, /rtp-archdetail/, 'the node detail rows are back between the canvas and the selection bar')
  assert.doesNotMatch(source, /const detailNodes =/, 'the detail rows are still computed')
  assert.ok(
    source.indexOf("className: 'rtp-annot'") > source.indexOf('onClear: clearSelection'),
    'the selection bar no longer follows the canvas'
  )
  assert.match(source, /tf\('已选择 \{count\} 个节点'/, 'the selection bar lost its count')
  assert.match(source, /onClick: quoteSelection/, 'the selection bar lost its quote button')
})

test('an id chip carries the same # as the hover badge', () => {
  /* The hover card already showed "#pet" while the selection bar under it and
     the work-item meta line showed a bare slug, so the same id read as two
     different things. A chip always carries the #; the quoted text stays bare
     because that is the id form the tools accept. */
  assert.match(chunk, /\{ text: `#\$\{data\.id\}`,/, 'the hover card lost the # on its node id')
  assert.match(
    source,
    /\.map\(\(id\) => h\('span', \{ key: id, className: 'rtp-pill' \}, `#\$\{id\}`\)\)/,
    'the selection bar shows a bare node id'
  )
  assert.match(
    source,
    /className: 'rtp-id' \}, `#\$\{entry\.id\}`\)/,
    'the work-item meta line shows a bare work-item id'
  )
  assert.match(source, /Nodes: \$\{selectedNodes\.join\(', '\)\}/, 'the quoted node ids stopped being bare')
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
  assert.match(source, /grid-template-columns:minmax\(50px,76px\) minmax\(0,1fr\)/, 'the group is not a two-column card')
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

test('an expanded experiment spans the full card width below its status buttons', () => {
  /* The status, withdraw and @ buttons used to reserve a right-hand column for
   * the whole open row, so the blocker and the other details wrapped only on
   * the left and left the space under those buttons empty. */
  assert.match(source, /\.rtp-row\.open>\.rtp-rowextra\{[^}]*flex:0 0 100%[^}]*padding-left:15px/, 'the expanded experiment detail does not take the full card width')
  assert.match(source, /\.rtp-row\.open>\.rtp-rowextra\{[^}]*width:100%[^}]*min-width:0/, 'the detail row can still be squeezed by its siblings')
  assert.match(source, /className: 'rtp-itemextra rtp-rowextra'/, 'the experiment details are not marked as a full-width row')
  const runStart = source.indexOf("key: entry.name,")
  assert.notEqual(runStart, -1, 'the experiment row is missing')
  const runEnd = source.indexOf('showFinishedRuns && finishedRuns.length < finishedRunsTotal', runStart)
  assert.notEqual(runEnd, -1, 'cannot find where the experiment row ends')
  const runRow = source.slice(runStart, runEnd)
  assert.ok(runRow.indexOf('rtp-rowextra') > runRow.indexOf("className: 'rtp-rowend'"), 'the detail row is still nested inside the main column beside the buttons')
  assert.doesNotMatch(runRow.slice(runRow.indexOf("className: 'rtp-rowmain'"), runRow.indexOf("className: 'rtp-rowend'")), /key: 'x'/, 'the experiment detail still sits inside the row main column')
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

  writePanelUi({ folded: { team: true, arch: true, runs: true, activity: true, nonsense: true } }, { file })
  assert.deepEqual(readPanelUi({ file }).folded, { team: true, arch: true, runs: true, activity: true }, 'only the known sections are kept')
  assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')), { folded: { team: true, arch: true, runs: true, activity: true } })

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
  /* The five-second poll hands over a freshly parsed card every time. Keying it
     on id and version, wrapping the callbacks and memoizing the flow element
     keeps the drawing subtree mounted while the payload itself is unchanged. */
  assert.match(source, /const cardKey = props\.card === null/)
  assert.match(source, /const card = React\.useMemo\(\(\) => props\.card, \[cardKey\]\)/)
  assert.match(source, /const handlers = React\.useMemo\(\(\) => \(\{/)
  assert.match(source, /const flow = React\.useMemo\(\(\) => \(Flow === null \? null : h\(Flow, \{/)
  assert.match(source, /copy: localeTick/, 'a language switch still reaches the canvas')
  assert.match(source, /const openTip = React\.useCallback/)
  assert.match(source, /onNodeHover: openTip/)
  assert.match(source, /onNodeHoverEnd: closeTip/)
})

test('the panel applies only the newest poll', () => {
  /* A slow roster read can let an older poll settle after a newer one. Without
     a sequence check the older answer overwrites the fresh team, which the
     panel shows as the member grid blanking and coming back. */
  assert.match(source, /const loadSeq = React\.useRef\(0\)/)
  assert.equal(
    (source.match(/seq !== loadSeq\.current/g) || []).length,
    2,
    'the success and failure paths must both ignore a stale poll'
  )
})

test('the architecture canvas keeps every hook above its early returns', () => {
  /* The lazy chunk starts as null, so the first render returns after seven
     hooks. A memo placed below those returns made the second render call an
     eighth hook, and React replaced the whole panel with 面板渲染失败. */
  const start = source.indexOf('const ArchitectureCanvas = React.memo(function ArchitectureCanvas')
  assert.notEqual(start, -1, 'ArchitectureCanvas is missing from panel/client.js')
  const end = source.indexOf('\n    let pluginCtx', start)
  assert.notEqual(end, -1, 'cannot find where ArchitectureCanvas ends')
  const body = source.slice(start, end)
  const firstReturn = body.indexOf("if (error !== '')")
  assert.notEqual(firstReturn, -1, 'ArchitectureCanvas lost its failure return')
  const hooks = (text) => (text.match(/React\.use[A-Z]/g) || []).length
  assert.equal(hooks(body.slice(0, firstReturn)), hooks(body), 'a hook sits below an early return; the lazy chunk load will crash the panel')
  assert.match(source, /const EMPTY_SELECTION = \[\]/, 'the flow fallback selection is undefined')
})

test('the real canvas renders through the lazy-load transition without changing its hook count', () => {
  /* React's rule is only observable at runtime, so run the shipped component
     against a hook engine that enforces it: the first render returns while the
     chunk is still null, and the second render runs after the chunk loads. */
  const start = source.indexOf('function ArchitectureCanvas(props) {')
  assert.notEqual(start, -1, 'ArchitectureCanvas is missing from panel/client.js')
  const close = source.indexOf('\n    })', start)
  assert.notEqual(close, -1, 'cannot find where ArchitectureCanvas ends')
  const fnSource = source.slice(start, close + '\n    }'.length)

  const hooks = []
  const setters = []
  let index = 0
  let previousCount = null
  const sameDeps = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((value, i) => Object.is(value, b[i]))
  const claim = (kind, init) => {
    const at = index
    index += 1
    if (hooks[at] === undefined) hooks[at] = { kind, ...init }
    else assert.equal(hooks[at].kind, kind, 'hook order changed between renders')
    return hooks[at]
  }
  const React = {
    memo: (component) => component,
    useState(initial) {
      const slot = claim('state', { value: initial })
      const set = (next) => { slot.value = typeof next === 'function' ? next(slot.value) : next }
      setters.push(set)
      return [slot.value, set]
    },
    useEffect() { claim('effect', {}) },
    useMemo(factory, deps) {
      const slot = claim('memo', { deps: undefined, value: undefined })
      if (slot.deps === undefined || !sameDeps(slot.deps, deps)) {
        slot.value = factory()
        slot.deps = deps
      }
      return slot.value
    },
    useRef(initial) {
      return claim('ref', { current: initial })
    },
    useCallback(callback, deps) {
      const slot = claim('callback', { deps: undefined, value: undefined })
      if (slot.deps === undefined || !sameDeps(slot.deps, deps)) {
        slot.value = callback
        slot.deps = deps
      }
      return slot.value
    }
  }

  function FakeFlow() { return null }
  const flowProps = []
  const h = (type, props, ...children) => {
    if (type === FakeFlow) flowProps.push(props || {})
    return { type, props: props || {}, children }
  }
  const empty = []
  const Component = new Function(
    'React', 'h', 't', 'sizeNode', 'tipText', 'KIND_LABELS', 'KIND_ACCENTS', 'loadArchFlow', 'EMPTY_SELECTION',
    `${fnSource}\nreturn ArchitectureCanvas`
  )(
    React,
    h,
    (text) => text,
    (node) => ({ ...node, x: 0, y: 0, w: 160, h: 56, lines: ['A'], fontSize: 14 }),
    (value) => String(value ?? ''),
    {},
    { module: 'accent' },
    () => new Promise(() => {}),
    empty
  )
  const draw = (props) => {
    index = 0
    const element = Component(props)
    if (previousCount !== null) {
      assert.equal(index, previousCount, 'the canvas called a different number of hooks than the previous render')
    }
    previousCount = index
    return element
  }
  const base = {
    card: { id: 'arch', version: 1, nodes: [{ id: 'n1', label: 'Node', description: 'detail', kind: 'module' }] },
    selected: undefined,
    copy: 0,
    onToggle() {},
    onNodeHover() {},
    onNodeHoverEnd() {},
    onMarquee() {},
    onClear() {}
  }

  draw(base)
  setters[0](() => FakeFlow)
  draw(base)
  assert.equal(flowProps.length, 1, 'the loaded chunk did not draw the flow')
  assert.equal(flowProps[0].selected, empty, 'a missing selection did not use the shared empty array')

  /* The poll hands over an equal card under a new object identity; neither the
     flow element nor its props may be rebuilt. */
  draw({ ...base, card: { ...base.card } })
  assert.equal(flowProps.length, 1, 'an equal card from the poll rebuilt the flow')
  draw({ ...base, card: { ...base.card }, copy: 1 })
  assert.equal(flowProps.length, 2, 'a language switch did not rebuild the node labels')
  draw({ ...base, card: { ...base.card, version: 2 } })
  assert.equal(flowProps.length, 3, 'a changed card did not rebuild the flow')
})

test('the architecture canvas zooms from its toolbar only', () => {
  /* React Flow zooms on the wheel by default, including the pinch gesture that
     arrives as ctrl+wheel, so setting the button callback alone is not enough:
     every wheel path has to be switched off and the wheel left to scroll the
     whole panel. */
  assert.match(chunk, /zoomOnScroll: false/, 'the wheel still zooms the canvas')
  assert.match(chunk, /zoomOnPinch: false/, 'ctrl+wheel still zooms the canvas')
  assert.match(chunk, /zoomActivationKeyCode: null/, 'a held key still enables wheel zoom')
  assert.match(chunk, /preventScrolling: false/, 'React Flow still swallows the wheel instead of letting the panel scroll')
  assert.match(chunk, /flowRef\.current\?\.zoomOut\(\)/, 'the toolbar lost its zoom-out button')
  assert.match(chunk, /flowRef\.current\?\.zoomIn\(\)/, 'the toolbar lost its zoom-in button')
})

test('the architecture canvas height is draggable and remembered per card', () => {
  /* The drawing used to be a fixed 320 px box. The bottom edge is now a
     separator the pointer can drag; the height is kept per card, so a tall
     method diagram does not stretch the implementation card too. */
  assert.match(source, /const ARCH_HEIGHT_KEY = 'dsh-research-team-panel:arch-height-v1'/, 'the canvas height has no storage key')
  assert.match(source, /const \[archHeights, setArchHeights\] = React\.useState\(readArchHeights\)/, 'a stored height is not restored on load')
  assert.match(source, /const \[archResizing, setArchResizing\] = React\.useState\(false\)/, 'a drag has no visual state')
  assert.match(source, /height: archHeightOf\(card\)/, 'the canvas is still drawn at a fixed height')
  assert.match(source, /className: `rtp-arch-resize\$\{archResizing \? ' is-dragging' : ''\}`/, 'the bottom edge is not a resize handle')
  assert.match(source, /role: 'separator'/, 'the handle is not exposed as a separator')
  assert.match(source, /onPointerDown: beginArchResize/, 'the handle cannot start a drag')
  assert.match(source, /onPointerMove: moveArchResize/, 'the drag does not follow the pointer')
  assert.match(source, /onPointerUp: endArchResize/, 'the drag does not commit on release')
  assert.match(source, /onLostPointerCapture: endArchResize/, 'a cancelled capture leaves the drag open')
  assert.match(source, /onDoubleClick: resetArchHeight/, 'a double-click does not restore the default height')
  assert.match(source, /onKeyDown: stepArchHeight/, 'the handle cannot be resized from the keyboard')
  assert.match(source, /\.rtp-arch-resize\{[^}]*cursor:ns-resize/, 'the handle does not show a resize cursor')
  assert.match(source, /\.rtp-arch-resize\{[^}]*touch-action:none/, 'a touch drag scrolls the panel instead of resizing')
  assert.match(source, /\.rtp-canvas-flow \.rtp-flow\{height:100%\}/, 'the lazy canvas ignores the new height')
  assert.match(source, /writeArchHeights\(archHeightsRef\.current\)/, 'a released height is not persisted')
})

test('the stored architecture height is clamped and scoped per card', () => {
  const start = source.indexOf('    const ARCH_HEIGHT_KEY')
  assert.notEqual(start, -1, 'the height store is missing from panel/client.js')
  const end = source.indexOf('\n    function readLitOpen', start)
  assert.notEqual(end, -1, 'cannot find where the height store ends')
  const store = new Map()
  const storage = {
    getItem(key) { return store.has(key) ? store.get(key) : null },
    setItem(key, value) { store.set(key, String(value)) }
  }
  const helper = new Function(
    'window',
    `${source.slice(start, end)}\nreturn { clampArchHeight, readArchHeights, writeArchHeights }`
  )({ localStorage: storage })

  assert.equal(helper.clampArchHeight(10), 180, 'a too-short drag is not raised to the floor')
  assert.equal(helper.clampArchHeight(99999), 1000, 'a too-tall drag is not capped')
  assert.equal(helper.clampArchHeight('nope'), 320, 'a non-numeric value does not fall back to the default')
  assert.equal(helper.clampArchHeight(487.6), 488, 'a fractional height is not rounded')

  helper.writeArchHeights({ method: 480, broken: 'x', ['__proto__']: 500 })
  const key = 'dsh-research-team-panel:arch-height-v1'
  assert.deepEqual(JSON.parse(store.get(key)), { method: 480 }, 'invalid entries reached storage')
  assert.deepEqual(helper.readArchHeights(), { method: 480 }, 'a stored height does not read back')

  store.set(key, JSON.stringify({ tall: 5000, small: 1, text: 'x' }))
  assert.deepEqual(helper.readArchHeights(), { tall: 1000, small: 180 }, 'a stored height is not clamped on read')
  store.set(key, '[1]')
  assert.deepEqual(helper.readArchHeights(), {}, 'a non-object store is not ignored')
  store.set(key, '{not json')
  assert.deepEqual(helper.readArchHeights(), {}, 'a corrupt store is not ignored')
})

test('an item waiting for acceptance is blue rather than amber', () => {
  /* in_review is the one status where the work is finished and only the user's
     acceptance is missing. It shared the amber tone of waiting and "needs
     approval", so a finished item read as still pending; the business blue
     separates it, and the dot and chip both read this one function. */
  const start = source.indexOf('function statusTone(status) {')
  assert.notEqual(start, -1, 'statusTone is missing from panel/client.js')
  const end = source.indexOf('\n    }', start)
  assert.notEqual(end, -1, 'cannot find where statusTone ends')
  const body = source.slice(start, end)
  assert.match(body, /value === 'in_review'\) return 'var\(--dsw-alias-state-business-primary\)'/, 'a waiting-for-acceptance item is not blue')
  assert.doesNotMatch(body, /value === 'in_review' \|\| value === 'waiting'/, 'in_review still shares the waiting tone')
  assert.match(body, /value === 'waiting'\) return 'var\(--dsw-alias-state-warn-primary\)'/, 'waiting lost its amber tone')
  assert.match(body, /value === 'in_progress' \|\| value === 'running'\) return 'var\(--dsw-alias-brand-primary\)'/, 'in progress changed tone')
  assert.match(body, /value === 'done' \|\| value === 'passed'\) return 'var\(--dsw-alias-state-success-primary\)'/, 'accepted work lost its green')
  assert.match(source, /className: 'rtp-dot', style: \{ background: statusTone\(entry\.status\) \}/, 'the work-item dot no longer takes the status tone')
  assert.match(source, /className: 'rtp-chip',[\s\S]{0,160}?color: statusTone\(entry\.status\)/, 'the work-item status chip no longer takes the status tone')
})

test('a step with no parent is reported instead of promoted to the top level', () => {
  /* The host ships every parent a step names, so this only covers a project
     whose parent file was deleted. Drawn as a top-level row the step reads as a
     deliverable waiting for acceptance, and its accept/return actions would be
     wrong; the list keeps it out and says which ids it left out. */
  assert.match(source, /const orphanSteps = cards\.filter\(\(entry\) => hasParentRef\(entry\) && cardIdSet\.has\(parentIdOf\(entry\)\) === false\)/, 'a step whose parent is missing is not detected')
  assert.match(source, /const orphanIds = new Set\(orphanSteps\.map\(\(entry\) => entry\.id\)\)/, 'the detected steps are not keyed by id')
  assert.match(source, /const openOrphans = orphanSteps\.filter\(\(entry\) => isFinishedCard\(entry\) === false\)/, 'finished steps are still reported instead of staying silent')
  assert.match(source, /const topCards = visibleCards\.filter\(\(entry\) => nested\.has\(entry\.id\) === false && orphanIds\.has\(entry\.id\) === false\)/, 'a parentless step still becomes a top-level row')
  assert.match(source, /const finishedCount = cards\.filter\(\(entry\) => isChildCard\(entry\) === false && orphanIds\.has\(entry\.id\) === false && isFinishedCard\(entry\)\)\.length/, 'a parentless step still counts as a finished item')
  assert.match(source, /className: 'rtp-hint' \}, tf\('有 \{count\} 个未关闭的内部步骤找不到父工作项/, 'the panel does not say which steps it left out')
  assert.match(source, /tf\('有 \{count\} 个未关闭的内部步骤找不到父工作项，无法显示：\{ids\}'/, 'the note lost its text')
  assert.match(source, /orphanSteps\.slice\(0, 6\)|openOrphans\.slice\(0, 6\)/, 'the note lists every id instead of the first few')
})

test('a narrow canvas keeps its connectors above a hairline', () => {
  /* The card is fitted to its box, so a phone-width canvas draws the same graph
     at roughly 0.3 scale. A 1.2-unit stroke lands under 0.4 of a CSS pixel and
     a 7-unit arrow under 2, in twelve percent ink: the nodes stay readable as
     filled shapes while the lines between them read as absent. The floors below
     hold a connector near one CSS pixel at any zoom and step aside once the
     zoom carries them on its own. */
  const start = chunk.indexOf('function edgeStrokeWidth(zoom) {')
  assert.notEqual(start, -1, 'edgeStrokeWidth is missing from the canvas chunk')
  const end = chunk.indexOf('function ArchitectureNode(props) {', start)
  assert.notEqual(end, -1, 'cannot find where the edge helpers end')
  const helpers = new Function(`${chunk.slice(start, end)}\nreturn { edgeStrokeWidth, edgeArrowScale, arrowPath, EDGE_STROKE }`)()
  /* What the user reads is the stroke after the viewport scale, so the floor has
     to be measured there, not in graph units. */
  for (const zoom of [0.15, 0.29, 0.305, 0.45, 0.693]) {
    const cssStroke = helpers.edgeStrokeWidth(zoom) * zoom
    assert.ok(cssStroke >= 1.04, `at ${zoom} scale the connector is ${cssStroke.toFixed(3)} CSS px wide`)
    const cssArrow = 7 * helpers.edgeArrowScale(zoom) * zoom
    assert.ok(cssArrow >= 5.5, `at ${zoom} scale the arrowhead is ${cssArrow.toFixed(2)} CSS px long`)
  }
  /* A wide canvas must keep the size it always had, or the fix trades one
     unreadable state for another. */
  assert.equal(helpers.edgeStrokeWidth(1), 1.2, 'the connector grew on a full-width canvas')
  assert.equal(helpers.edgeArrowScale(1), 1, 'the arrowhead grew on a full-width canvas')
  assert.equal(helpers.edgeStrokeWidth(NaN), 1.2, 'a missing zoom does not fall back to the plain width')
  assert.equal(helpers.edgeArrowScale(undefined), 1, 'a missing zoom does not fall back to the plain arrow')
  /* The arrowhead is a closed triangle with its tip on the target point, and it
     now takes its size from the caller instead of a constant inside the path. */
  const arrow = helpers.arrowPath(100, 50, 80, 50, 7, 4.4)
  const points = [...arrow.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map((hit) => [Number(hit[1]), Number(hit[2])])
  assert.equal(points.length, 3, 'the arrowhead is not a triangle')
  assert.deepEqual(points[0], [100, 50], 'the arrowhead tip left the target point')
  const span = Math.max(...points.map((point) => Math.abs(point[0] - 100)))
  assert.equal(Math.round(span), 7, 'the arrowhead ignores the length it is given')
  /* A theme token that resolves to nothing would leave the stroke unpainted,
     which is the same "no lines" report by another route. */
  assert.match(helpers.EDGE_STROKE, /^var\(--dsw-alias-border-l3,\s*rgba\(/, 'the connector has no fallback ink')
  assert.match(chunk, /strokeWidth: edgeStrokeWidth\(viewportZoom\)/, 'the connector ignores the current zoom')
  assert.match(chunk, /const arrow = edgeArrowScale\(viewportZoom\)/, 'the arrowhead ignores the current zoom')
  assert.match(chunk, /const viewportZoom = Number\(data\.zoom\)/, 'the edge no longer receives the zoom')
  assert.match(chunk, /boxes: boxMap, zoom: zoom3 \/ 100 \}/, 'the edges are not rebuilt with the current zoom')
  assert.match(chunk, /\}, \[edges, nodes, zoom3\]\)/, 'the edge memo does not rerun when the zoom changes')
})

test('a shell that caps every svg cannot collapse the edge layer', () => {
  /* React Flow gives every edge its own absolutely positioned <svg> that keeps
     its intrinsic 300x150 box inside a zero-width edge container, so the path
     can draw outside the canvas box. dsh-mobile's shell caps every image, video,
     canvas and svg at max-width:100% for the narrow screen; against that
     zero-width parent the cap resolves to zero, the svg keeps a width of zero,
     and the browser paints none of the connectors while the HTML nodes stay
     exactly where they were. The canvas re-asserts the edge layer out of any
     such blanket cap. */
  const css = chunk.match(/module2\.exports = '\.rtp-flow\{([\s\S]*?)';/)[1]
  const counter = '.rtp-flow .react-flow__edges svg{max-width:none}'
  assert.ok(css.includes(counter), 'the edge svg is back under a shell max-width cap')
  /* Two class selectors beat the shell's one class, so the cascade needs no
     !important here. */
  assert.equal(counter.slice(0, counter.indexOf('{')).split('.').length - 1, 2, 'the counter rule is too weak to outrank a shell cap')
  /* No other canvas rule may cap an svg, or the same collapse comes back. */
  const capsSvg = css.split('\\n').filter((rule) => /svg/.test(rule) && /max-width:\s*(?!none)/.test(rule))
  assert.deepEqual(capsSvg, [], 'another canvas rule caps the svg width')
})
