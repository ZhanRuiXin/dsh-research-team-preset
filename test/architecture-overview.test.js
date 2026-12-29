import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

import { corePrompt, litePrompt } from '../plugin/prompt.js'
import {
  listArchitectureCards,
  normalizeArchitectureCard,
  readArchitectureCard,
  renderArchitecture,
  saveArchitectureCard,
  setArchitectureArchived
} from '../plugin/index.js'
import { activeArchitectureCount, architectureArchiveHint } from '../plugin/architecture-store.js'

const role = (name) => fs.readFileSync(new URL(`../prompt/roles/${name}.md`, import.meta.url), 'utf8')
const makeRoot = () => fs.mkdtempSync(path.join(os.tmpdir(), 'research-team-overview-'))

test('architecture prompts show only the model-design overview with soft 3-16 nodes and active-card limits', () => {
  const core = corePrompt()
  const lite = litePrompt()
  const designer = role('designer')
  const builder = role('builder')
  for (const text of [core, lite, designer, builder]) {
    assert.match(text, /model design's (computational )?(structure\/overview|overview)/i)
    assert.match(text, /3[–-]16/)
    assert.match(text, /no implementation module lists|not implementation module lists|not implementation module inventories/i)
    assert.doesNotMatch(text, /3[–-]8|3 to 8/)
  }
  for (const text of [core, lite, designer]) {
    assert.match(text, /5 active unarchived/i)
    assert.match(text, /archive.*(above 3|past 3|once above 3)/i)
  }
  assert.doesNotMatch(builder, /own the implementation architecture cards/)
  assert.match(builder, /implementation (is authoritative|wins)|faithful to the implementation/i)
  for (const name of ['runner', 'lead']) {
    const brief = role(name)
    assert.match(brief, /model-design overview card IDs/)
    assert.doesNotMatch(brief, /implementation card IDs|implementation architecture cards|method and implementation/i)
  }
})

test('sixteen nodes save, while the hard cap of 200 nodes stays in place', () => {
  const root = makeRoot()
  try {
    const nodes = Array.from({ length: 16 }, (_, index) => ({ id: `n${index}`, label: `Step ${index + 1}` }))
    const edges = nodes.slice(1).map((node, index) => ({ from: nodes[index].id, to: node.id }))
    const saved = saveArchitectureCard(root, { id: 'sixteen', title: 'Sixteen', nodes, edges })
    assert.equal(saved.error, undefined, saved.error)
    assert.equal(saved.nodes.length, 16)
    const many = Array.from({ length: 201 }, (_, index) => ({ id: `m${index}`, label: `Node ${index + 1}` }))
    assert.equal(normalizeArchitectureCard({ id: 'many', nodes: many }).nodes.length, 200)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('active unarchived cards are capped at five and above three the output asks to archive', () => {
  const root = makeRoot()
  const save = (id) => {
    const result = saveArchitectureCard(root, { id, title: id, nodes: [{ id: 'n', label: id }] })
    assert.equal(result.error, undefined, result.error)
    return result
  }
  try {
    for (const id of ['a', 'b', 'c']) save(id)
    assert.equal(activeArchitectureCount(root), 3)
    assert.equal(architectureArchiveHint(3), '')
    assert.doesNotMatch(renderArchitecture(listArchitectureCards(root), { op: 'list' })[0].text, /Archive obsolete/)
    save('d')
    assert.equal(activeArchitectureCount(root), 4)
    assert.match(architectureArchiveHint(4), /archive/i)
    assert.match(renderArchitecture(listArchitectureCards(root), { op: 'list' })[0].text, /Active unarchived architecture cards: 4.*Archive obsolete or superseded cards/)
    save('e')
    const blocked = saveArchitectureCard(root, { id: 'f', title: 'f', nodes: [{ id: 'n', label: 'f' }] })
    assert.match(blocked.error, /limit reached \(5\).*archive/i)
    const updated = saveArchitectureCard(root, { ...readArchitectureCard(root, 'e'), title: 'e2' }, 1)
    assert.equal(updated.error, undefined, updated.error)
    assert.equal(updated.version, 2)
    const hintRendered = renderArchitecture({ ...updated, archiveHint: architectureArchiveHint(4) }, { op: 'save' })[0].text
    assert.match(hintRendered, /Archive obsolete or superseded cards/)

    assert.equal(setArchitectureArchived(root, 'e', true).archived, true)
    save('f')
    assert.equal(activeArchitectureCount(root), 5)
    assert.match(setArchitectureArchived(root, 'e', false).error, /Cannot restore.*5 active unarchived/)
    const archivedTouch = saveArchitectureCard(root, { ...readArchitectureCard(root, 'e'), description: 'kept' })
    assert.equal(archivedTouch.error, undefined, archivedTouch.error)
    assert.equal(archivedTouch.archived, true)
    assert.equal(setArchitectureArchived(root, 'a', true).archived, true)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})

test('a legacy workspace above five active cards may update existing cards but cannot add or restore one', () => {
  const root = makeRoot()
  try {
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      assert.equal(saveArchitectureCard(root, { id, title: id, nodes: [{ id: 'n', label: id }] }).error, undefined)
    }
    const dir = path.join(root, '.research', 'architecture')
    const legacy = { ...readArchitectureCard(root, 'e'), id: 'legacy', version: 1, title: 'legacy' }
    fs.writeFileSync(path.join(dir, 'legacy.json'), `${JSON.stringify(legacy, null, 2)}\n`)
    assert.equal(activeArchitectureCount(root), 6)
    assert.match(saveArchitectureCard(root, { id: 'g', title: 'g', nodes: [{ id: 'n', label: 'g' }] }).error, /limit reached \(5\)/)
    const updated = saveArchitectureCard(root, { ...legacy, title: 'legacy2' }, 1)
    assert.equal(updated.error, undefined, updated.error)
    assert.equal(updated.version, 2)
    assert.equal(setArchitectureArchived(root, 'legacy', true).archived, true)
    assert.equal(activeArchitectureCount(root), 5)
    assert.match(setArchitectureArchived(root, 'legacy', false).error, /Cannot restore.*5 active unarchived/)
  } finally {
    fs.rmSync(root, { recursive: true, force: true })
  }
})
