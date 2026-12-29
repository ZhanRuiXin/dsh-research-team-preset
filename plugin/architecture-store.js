import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export function sanitizeCardId(value) {
  const id = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) ? id : undefined
}

export const ARCH_ACTIVE_SOFT = 3
export const ARCH_ACTIVE_MAX = 5

export function architectureDir(root) {
  return path.join(root, '.research', 'architecture')
}

export function readArchitectureCard(root, id) {
  const cardId = sanitizeCardId(id)
  if (cardId === undefined) return undefined
  try {
    return JSON.parse(fs.readFileSync(path.join(architectureDir(root), `${cardId}.json`), 'utf8'))
  } catch {
    return undefined
  }
}

export function activeArchitectureCount(root) {
  const dir = architectureDir(root)
  let names = []
  try {
    names = fs.readdirSync(dir).filter((name) => name.endsWith('.json'))
  } catch {
    return 0
  }
  let count = 0
  for (const name of names) {
    const id = name.slice(0, -5)
    if (sanitizeCardId(id) === undefined) continue
    const card = readArchitectureCard(root, id)
    if (card !== undefined && card.archived !== true) count += 1
  }
  return count
}

export function architectureArchiveHint(activeCount) {
  const active = Number(activeCount) || 0
  if (active <= ARCH_ACTIVE_SOFT) return ''
  return `Active unarchived architecture cards: ${active} (soft threshold ${ARCH_ACTIVE_SOFT}, limit ${ARCH_ACTIVE_MAX}). Archive obsolete or superseded cards with research_architecture op=archive.`
}

export function storeJson(file, data) {
  fs.mkdirSync(path.dirname(file), {recursive:true})
  const tmp = `${file}.${randomUUID()}.tmp`
  try {
    fs.writeFileSync(tmp, `${JSON.stringify(data,null,2)}\n`, {flag:'wx'})
    fs.renameSync(tmp,file)
  } finally { fs.rmSync(tmp,{force:true}) }
}

export function setArchitectureArchived(root, id, archived, retirement) {
  const clean = sanitizeCardId(id)
  if (clean === undefined) return { error: 'id must match [a-z0-9][a-z0-9_-]{0,63}' }
  const card = readArchitectureCard(root, clean)
  if (!card || card.id !== clean) return { error: `No architecture card "${clean}".` }
  if (archived !== true && card.archived === true && activeArchitectureCount(root) >= ARCH_ACTIVE_MAX) {
    return { error: `Cannot restore architecture card "${clean}": ${ARCH_ACTIVE_MAX} active unarchived cards already exist. Archive an obsolete card first.` }
  }
  const next = { ...card, archived: archived === true, archivedAt: archived === true ? new Date().toISOString() : '' }
  if (retirement) next.retirement = retirement
  else delete next.retirement
  storeJson(path.join(architectureDir(root),`${clean}.json`),next)
  return {id:clean, archived:next.archived, card:next}
}
