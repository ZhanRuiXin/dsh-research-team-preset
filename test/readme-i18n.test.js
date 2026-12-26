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
    assert.equal(h2, 23, `${path.basename(file)} has ${h2} level-2 headings`)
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

/* The language switcher always lists each language in its own script, so those
   three names are the only CJK allowed in the non-Chinese READMEs. */
function withoutLanguageSwitcher(text) {
  return text
    .split('\n')
    .filter((line) => !(line.includes('README.zh-CN.md') && line.includes('README.ja.md')))
    .join('\n')
}

const CHINESE_UI_LABELS = [
  '智能体团队协作', '已完成', '工作项', '阻塞项决策方式', '人工决策', '智能决策',
  '确认完成', '退回', '团队配置', '新建配置', '配置名称', '删除配置', '默认配置', '快速实验'
]

for (const { lang, file } of ALL) {
  if (lang === 'zh-CN' || lang === 'zh-TW') continue
  test(`${lang}: does not leave Chinese UI labels or sample data in the prose`, () => {
    const body = withoutLanguageSwitcher(fs.readFileSync(file, 'utf8'))
    if (lang === 'ja') {
      /* Japanese shares the characters 文献 and 作業項目, so check the specific
         Simplified Chinese labels rather than forbidding every CJK character. */
      const left = CHINESE_UI_LABELS.filter((label) => body.includes(label))
      assert.deepEqual(left, [], `${path.basename(file)} still carries Chinese labels: ${left.join(', ')}`)
      return
    }
    const cjk = body.split('\n').filter((line) => /[\u3400-\u9fff]/.test(line))
    assert.deepEqual(cjk, [], `${path.basename(file)} still carries CJK text: ${cjk.slice(0, 3).join(' | ').slice(0, 400)}`)
  })
}

for (const { lang, file } of [{ lang: 'zh-CN', file: DOCS.find((item) => item.lang === 'zh-CN').file }, { lang: 'zh-TW', file: DOCS.find((item) => item.lang === 'zh-TW').file }]) {
  test(`${lang}: keeps the Simplified Chinese labels the plugin actually shows`, () => {
    const text = fs.readFileSync(file, 'utf8')
    for (const label of ['智能体团队协作', '已完成', '团队配置', '新建配置', '配置名称', '删除配置']) {
      assert.ok(text.includes(label), `${path.basename(file)} should keep the real UI label ${label}`)
    }
  })
}

/* DSH publishes a custom preset's name and description as plain text, so the
   preset's selector labels are English in every locale. The READMEs must name
   those labels, not translations that do not exist in the UI. */
const TRANSLATED_PRESET_NAMES = [
  '科研模式', '科研团队模式', '科研團隊模式', 'Forschungsmodus', 'Forschungs-Teammodus',
  'Mode recherche', 'mode recherche', 'mode équipe de recherche', 'Modo de investigación',
  'modo de investigación', 'modo de equipo de investigación', 'Modo de pesquisa', 'modo de pesquisa',
  'modo equipe de pesquisa', 'Режим исследован', 'режим исследован', 'режиме исследовательской команды',
  '리서치 팀 모드', '리서치 모드', 'リサーチモード', 'リサーチチームモード',
  'وضع فريق البحث', 'وضع البحث', 'रिसर्च टीम मोड', 'रिसर्च मोड'
]

for (const { lang, file } of ALL) {
  test(`${lang}: names the presets as the selector shows them`, () => {
    const text = fs.readFileSync(file, 'utf8')
    assert.ok(text.includes('Research Mode'), `${path.basename(file)} must name Research Mode`)
    assert.ok(text.includes('Research Team Mode'), `${path.basename(file)} must name Research Team Mode`)
    const old = TRANSLATED_PRESET_NAMES.filter((name) => text.includes(name))
    assert.deepEqual(old, [], `${path.basename(file)} still uses translated preset labels: ${old.join(', ')}`)
  })
}

const SAMPLE_PROFILE_NAMES = {
  en: 'Quick experiment',
  ar: 'تجربة سريعة',
  de: 'Schnelles Experiment',
  es: 'Experimento rápido',
  fr: 'Expérience rapide',
  hi: 'त्वरित प्रयोग',
  ja: 'クイック実験',
  ko: '빠른 실험',
  'pt-BR': 'Experimento rápido',
  ru: 'Быстрый эксперимент',
  'zh-CN': '快速实验',
  'zh-TW': '快速實驗'
}

for (const { lang, file } of ALL) {
  test(`${lang}: example settings use the canonical default name and a localized sample profile`, () => {
    const text = fs.readFileSync(file, 'utf8')
    assert.ok(text.includes('"name": "Default profile"'), `${path.basename(file)} should use the stored canonical default name`)
    assert.ok(!text.includes('"name": "默认配置"'), `${path.basename(file)} still stores the legacy default name`)
    assert.ok(text.includes(`"name": "${SAMPLE_PROFILE_NAMES[lang]}"`), `${path.basename(file)} should localize the sample profile name`)
    assert.ok(!text.includes('"name": "快速实验"') || lang === 'zh-CN', `${path.basename(file)} still carries the Chinese sample name`)
  })
}

const ENGLISH_IMAGE_ALTS = {
  'lead-flow-en.png': 'How the Lead routes work through the team',
  'panel-en.png': 'Research panel with illustrative project data'
}

for (const { lang, file } of DOCS) {
  test(`${lang}: translates both figure alt texts`, () => {
    const text = fs.readFileSync(file, 'utf8')
    const found = []
    for (const match of text.matchAll(/!\[([^\]]*)\]\((?:docs\/)?images\/([^)]+)\)/g)) {
      found.push({ alt: match[1], src: match[2] })
    }
    for (const match of text.matchAll(/<img\s+src="(?:docs\/)?images\/([^"]+)"\s+alt="([^"]+)"/g)) {
      found.push({ alt: match[2], src: match[1] })
    }
    assert.equal(found.length, 2, `${path.basename(file)} should show the flow diagram and the panel screenshot`)
    for (const { alt, src } of found) {
      assert.ok(alt.trim() !== '', `${path.basename(file)} has an empty alt for ${src}`)
      const english = ENGLISH_IMAGE_ALTS[src]
      if (english !== undefined) {
        assert.notEqual(alt, english, `${path.basename(file)} left the English alt for ${src}`)
      }
    }
  })
}
