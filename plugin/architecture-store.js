import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export function sanitizeCardId(value) {
  const id = typeof value === 'string' ? value.trim().toLowerCase() : ''
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(id) ? id : undefined
}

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
  const next = { ...card, archived: archived === true, archivedAt: archived === true ? new Date().toISOString() : '' }
  if (retirement) next.retirement = retirement
  else delete next.retirement
  storeJson(path.join(architectureDir(root),`${clean}.json`),next)
  return {id:clean, archived:next.archived, card:next}
}
