import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Display metadata is what Plugin Manager and Settings read without activating
// a plugin: `meta.title` and `meta.description` from an exported locale JSON,
// plus an icon from an exported resource. A missing locale or a malformed icon
// leaves the page with the package.json fallback or the default artwork, so the
// shipped files are checked here instead of in a browser.
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const readJson = (file) => JSON.parse(read(file))

function localised(locale, title, description) {
  assert.ok(title && title.length > 2, `${locale}: meta.title is missing`)
  assert.ok(description && description.length > 120, `${locale}: meta.description is too short`)
  assert.ok(description.length <= 900, `${locale}: meta.description reads as a paragraph, not a one-line summary`)
  // English titles are sentence case: only the first word and proper nouns
  // capitalise, so a title that is mostly capitals is a copy mistake.
  if (locale === 'en') assert.match(title, /^[A-Z]/)
  assert.ok(!title.endsWith('.'), `${locale}: meta.title is a label, not a sentence`)
}

test('the bundle carries the sidebar as a private in-package module', () => {
  const bundle = readJson('package.json')
  const panel = readJson('panel/package.json')
  assert.equal(bundle.exports['./locale/*.json'], './locale/*.json', 'the bundle: ./locale/*.json export is missing')
  assert.equal(bundle.exports['./icon'], './icon.svg', 'the bundle: ./icon export is missing')
  assert.ok(bundle.files.includes('locale/*.json'), 'the bundle files list omits locale/*.json')
  assert.ok(bundle.files.includes('icon.svg'), 'the bundle files list omits icon.svg')
  assert.ok(bundle.files.includes('panel/'), 'the bundle files list omits panel/')
  assert.equal(panel.exports['./client'], './client.js')
  assert.equal(panel.dsh.client.platform, 'web')
  // The sidebar row names this private in-bundle package, and the preset
  // tarball carries its sources under panel/; a separately published panel
  // would be an extra package this design does not have.
  assert.equal(panel.private, true, 'the sidebar manifest stays private: it ships inside the bundle')
  assert.equal(panel.version, bundle.version, 'the panel manifest tracks the bundle version')
  assert.equal(bundle.dependencies?.['dsh-research-team-panel'], undefined, 'the bundle must not depend on a separately published panel')
  assert.equal(panel.publishConfig, undefined, 'the private panel must not be publishable')
  assert.ok(fs.existsSync(path.join(root, 'panel', 'index.js')), 'panel/index.js is missing')
})

test('the bundle declares the DSH versions it was checked against', () => {
  const manifest = readJson('package.json')
  assert.equal(typeof manifest.engines?.dsh, 'string', 'engines.dsh is the only DSH compatibility gate')
  // A prerelease lower bound must carry its suffix, otherwise the running
  // alpha is rejected by an otherwise matching range. 0.4.1-alpha.1 is the
  // release whose Agent Mode tools (CUA, cordis and document) and model discovery
  // this bundle's presets mount.
  assert.equal(manifest.engines.dsh, '^0.4.1-alpha.1')
})

test('each locale carries a title and a description with the entry points', () => {
  const locales = ['locale/en.json', 'locale/zh.json', 'panel/locale/en.json', 'panel/locale/zh.json']
  for (const file of locales) {
    const { meta } = readJson(file)
    assert.ok(meta && typeof meta === 'object', `${file}: meta is missing`)
    localised(file, meta.title, meta.description)
    assert.equal(meta.detail, undefined, `${file}: no detail document is shipped, so meta.detail must stay absent`)
  }
  const en = readJson('locale/en.json').meta
  const zh = readJson('locale/zh.json').meta
  // DSH publishes a custom preset's name and description as unlocalized text,
  // so both locales name the English preset labels the selector actually shows;
  // the plugin's own tabs and buttons still follow the locale.
  for (const label of ['Research Team Mode', 'Research Mode', 'the Research tab', 'Plugins page']) {
    assert.ok(en.description.includes(label), `locale/en.json must name the exact UI label ${label}`)
  }
  for (const label of ['Research Team Mode', 'Research Mode', '科研', '插件']) {
    assert.ok(zh.description.includes(label), `locale/zh.json must name the exact UI label ${label}`)
  }
  for (const locale of [en, zh]) {
    assert.doesNotMatch(locale.description, /Research Lite|科研轻量模式|轻量模式/)
  }
  // Limitations are part of the description: extra model turns, local writes,
  // and what turning the bundle off does.
  assert.match(en.description, /Extra model requests/)
  assert.match(en.description, /Turning the bundle off/)
  assert.notEqual(en.description, zh.description, 'the Chinese description is not translated')
})

test('both icons are self-contained 36 by 36 artworks', () => {
  for (const file of ['icon.svg', 'panel/icon.svg']) {
    const svg = read(file)
    assert.ok(fs.statSync(path.join(root, file)).size <= 256 * 1024, `${file}: icon exceeds 256 KiB`)
    assert.match(svg, /width="36"/)
    assert.match(svg, /height="36"/)
    assert.match(svg, /viewBox="0 0 36 36"/)
    for (const banned of ['<script', '<style', '<image', '<foreignObject', '<text', 'href=']) {
      assert.ok(!svg.includes(banned), `${file}: the icon must not contain ${banned}`)
    }
  }
})

test('the sidebar row mounts the in-bundle panel by its package name', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /id: research-team-panel/)
  assert.match(patch, /name: 'dsh-research-team-panel'/)
  assert.ok(!/name: '\.\/panel\/index\.js'/.test(patch), 'the row must keep mounting by package name')
})

test('every README states the docs naming rule and keeps its heading skeleton', () => {
  // The naming rule is policy, so the twelve translated READMEs must carry it
  // too, not only the English root file; a paragraph that drifts out of one
  // language is a reader-visible gap.
  const english = read('README.md')
  const translated = fs
    .readdirSync(path.join(root, 'docs'))
    .filter((name) => /^README\..+\.md$/.test(name))
    .map((name) => `docs/${name}`)
  assert.equal(translated.length, 11, 'the bundle ships eleven translated READMEs')
  for (const file of ['README.md', ...translated]) {
    const readme = read(file)
    assert.match(readme, /`001-<slug>`/, `${file}: the report numbering rule is missing`)
    assert.match(readme, /`docs\/reports\/INDEX\.md`/, `${file}: the report index is missing`)
    assert.match(readme, /`docs\/design\/<design-id>\.md`/, `${file}: the design file naming rule is missing`)
    assert.match(readme, /`NN-<slug>\.tex`/, `${file}: the paper section naming rule is missing`)
    assert.match(readme, /`docs\/figures\/fig-<slug>\.<ext>`/, `${file}: the shared figure naming rule is missing`)
    assert.match(readme, /`deliverables`/, `${file}: deliverables registration is missing`)
    const h2 = readme.match(/^## /gm)?.length ?? 0
    const h3 = readme.match(/^### /gm)?.length ?? 0
    assert.equal(h2, 23, `${file}: expected 23 level-two headings`)
    assert.equal(h3, 13, `${file}: expected 13 level-three headings`)
  }
  assert.match(english, /one canonical file/, 'the English README states the canonical-file rule')
})
