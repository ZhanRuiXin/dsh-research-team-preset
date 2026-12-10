import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

/*
 * The translated READMEs are hand-maintained, so they drift silently: a release
 * bumps the root README and leaves every `docs/README.*` pointing at the old
 * install spec, or a paragraph is added in English and never translated. These
 * checks pin the parts a translation must share with the English source.
 */
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).version
const LANGS = ['ar', 'de', 'es', 'fr', 'hi', 'ja', 'ko', 'pt-BR', 'ru', 'zh-CN', 'zh-TW']
const DOCS = LANGS.map((lang) => ({ lang, file: path.join(root, 'docs', `README.${lang}.md`) }))
const ALL = [{ lang: 'en', file: path.join(root, 'README.md') }].concat(DOCS)

/* English sentences that must not survive inside a translation. They are
   distinctive enough to catch a paragraph that was never translated, and all
   of them appear in the English README. */
const ENGLISH_PROBES = [
  'The Lead routes assignments to the eight specialist roles',
  'The Research sidebar with a neutral demo project',
  'Each role writes only inside its own envelope',
  'Work that may span sessions',
  'On resume the agent calls'
]

for (const { lang, file } of ALL) {
  const text = fs.readFileSync(file, 'utf8')

  test(`${lang}: keeps the README section structure`, () => {
    const h2 = (text.match(/^## /gm) ?? []).length
    const h3 = (text.match(/^### /gm) ?? []).length
    assert.equal(h2, 24, `${path.basename(file)} has ${h2} level-2 headings`)
    assert.equal(h3, 13, `${path.basename(file)} has ${h3} level-3 headings`)
  })

  test(`${lang}: installs the current release`, () => {
    assert.ok(text.includes(`dsh-research-team-preset@${version}`), `missing @${version} install spec`)
    assert.ok(text.includes(`#v${version}`), `missing #v${version} pin`)
    const header = text.split('\n')[6] ?? ''
    assert.ok(header.includes(version), `version line reads "${header}"`)
    const npm = [...text.matchAll(/dsh-research-team-preset@(\d+\.\d+\.\d+)/g)].map((match) => match[1])
    const tags = [...text.matchAll(/#v(\d+\.\d+\.\d+)/g)].map((match) => match[1])
    assert.deepEqual([...new Set(npm)], [version], 'every install spec names the current release')
    assert.deepEqual([...new Set(tags)], [version], 'every git pin names the current tag')
  })
}

for (const { lang, file } of DOCS) {
  const text = fs.readFileSync(file, 'utf8')

  test(`${lang}: no English paragraph is left untranslated`, () => {
    const body = text
      .replace(/```[\s\S]*?```/g, '')
      .replace(/`[^`\n]*`/g, '')
    const left = ENGLISH_PROBES.filter((probe) => body.includes(probe))
    assert.deepEqual(left, [], `${path.basename(file)} still carries: ${left.join('; ')}`)
  })
}

/* One block per paragraph, list or table, so a section's block count says how
   many parts the English source has. A translation that drops or merges a part
   while the heading count still matches lands here. */
function blockCounts(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  const counts = []
  let fenced = false
  let open = false
  for (const line of lines) {
    if (/^```/.test(line)) {
      fenced = !fenced
      if (!open) counts[counts.length - 1] += 1
      open = true
      continue
    }
    if (fenced) continue
    if (/^## /.test(line)) {
      counts.push(0)
      open = false
      continue
    }
    if (line.trim() === '') {
      open = false
      continue
    }
    if (!open) {
      if (counts.length === 0) counts.push(0)
      counts[counts.length - 1] += 1
      open = true
    }
  }
  return counts
}

const englishBlocks = blockCounts(fs.readFileSync(path.join(root, 'README.md'), 'utf8'))

for (const { lang, file } of DOCS) {
  test(`${lang}: carries the same parts as the English README`, () => {
    const mine = blockCounts(fs.readFileSync(file, 'utf8'))
    assert.equal(mine.length, englishBlocks.length, `${path.basename(file)} has ${mine.length} sections`)
    const off = mine
      .map((count, index) => ({ index, count, expected: englishBlocks[index] }))
      .filter((row) => row.count !== row.expected)
      .map((row) => `section ${row.index}: ${row.count} of ${row.expected}`)
    assert.deepEqual(off, [], `${path.basename(file)} is out of step: ${off.join(', ')}`)
  })
}
