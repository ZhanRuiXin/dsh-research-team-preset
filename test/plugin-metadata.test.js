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
  for (const [name, manifest] of [['dsh-research-team-preset', bundle], ['dsh-research-team-panel', panel]]) {
    assert.equal(manifest.exports['./locale/*.json'], './locale/*.json', `${name}: ./locale/*.json export is missing`)
    assert.equal(manifest.exports['./icon'], './icon.svg', `${name}: ./icon export is missing`)
    assert.ok(fs.existsSync(path.join(root, 'icon.svg')) || fs.existsSync(path.join(root, 'panel', 'icon.svg')))
  }
  assert.ok(bundle.files.includes('locale/*.json'), 'the bundle files list omits locale/*.json')
  assert.ok(bundle.files.includes('icon.svg'), 'the bundle files list omits icon.svg')
  for (const file of ['panel/index.js', 'panel/client.js', 'panel/package.json', 'panel/icon.svg', 'panel/locale/*.json', 'panel/LICENSE']) {
    assert.ok(bundle.files.includes(file), `the bundle files list omits ${file}`)
  }
  assert.equal(panel.exports['./client'], './client.js')
  assert.equal(panel.dsh.client.platform, 'web')
  // dsh-client-modules walks up from the relative row target to this manifest
  // and reads dsh.client and ./client, so the sidebar keeps its own client
  // bundle without being a package of its own.
  assert.equal(panel.private, true, 'the sidebar manifest stays private: it ships inside the bundle')
  assert.equal(panel.version, bundle.version, 'the panel manifest tracks the bundle version')
  assert.equal(typeof panel.license, 'string')
  assert.equal(panel.repository.directory, 'panel')
  assert.equal(typeof panel.engines?.dsh, 'string', 'the panel declares its DSH range too')
  assert.match(panel.engines.dsh, />=0\.2\.3-alpha\.3/)
  assert.equal(typeof panel.engines?.node, 'string')
  assert.ok(fs.existsSync(path.join(root, 'panel', 'LICENSE')), 'panel/LICENSE is missing')
  assert.equal(bundle.dependencies?.['dsh-research-team-panel'], undefined, 'the bundle must not depend on a separately published panel')
  assert.equal(panel.publishConfig, undefined, 'the private panel must not be publishable')
})

test('the bundle declares the DSH versions it was checked against', () => {
  const manifest = readJson('package.json')
  assert.equal(typeof manifest.engines?.dsh, 'string', 'engines.dsh is the only DSH compatibility gate')
  // A prerelease lower bound must carry its suffix, otherwise the running
  // alpha is rejected by an otherwise matching range. alpha.3 is the first
  // release with the subagents roster the panel reads.
  assert.match(manifest.engines.dsh, />=0\.2\.3-alpha\.3/)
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
  for (const label of ['科研团队模式', '科研', 'Plugins page']) {
    assert.ok(en.description.includes(label), `locale/en.json must name the exact UI label ${label}`)
  }
  for (const label of ['科研团队模式', '科研', '插件']) {
    assert.ok(zh.description.includes(label), `locale/zh.json must name the exact UI label ${label}`)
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

test('the sidebar row mounts the in-bundle panel by a relative specifier', () => {
  const patch = read('cordis.patch.yml')
  assert.match(patch, /id: research-team-panel/)
  // A bare package name needs the panel installed beside the bundle, which a
  // registry install of this one package does not provide. The relative target
  // resolves inside the tarball; dsh-client-modules still mounts the client
  // half from the nearest package.json. The Plugins page shows this row as its
  // module path because display metadata needs a package specifier.
  assert.match(patch, /name: '\.\/panel\/index\.js'/)
  assert.ok(!/name: 'dsh-research-team-panel'/.test(patch), 'the row must not name a separate package')
  assert.ok(fs.existsSync(path.join(root, 'panel', 'index.js')), 'the relative row target is missing')
})
