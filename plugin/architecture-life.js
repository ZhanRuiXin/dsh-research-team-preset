import fs from 'node:fs'
import path from 'node:path'
import { deriveRunState, isOpenRunState, readExperimentSettings } from './runs.js'
import { readArchitectureCard, sanitizeCardId, setArchitectureArchived, storeJson } from './architecture-store.js'

const settingsFile = root => path.join(root,'.research','architecture-settings.json')
const retired = {
  item: new Set(['done','canceled']),
  design: new Set(['closed','rejected','superseded','canceled'])
}

export function isRetired(kind,status) {
  return retired[kind].has(status)
}

export function autoArchiveEnabled(root) {
  try { return JSON.parse(fs.readFileSync(settingsFile(root),'utf8')).enabled === true }
  catch (error) { return error.code === 'ENOENT' }
}

export function setAutoArchive(root, enabled) {
  if (typeof enabled !== 'boolean') return {error:'Expected a boolean auto-archive setting.'}
  storeJson(settingsFile(root),{enabled})
  return {enabled}
}

function entries(dir) {
  try { return fs.readdirSync(dir,{withFileTypes:true}) }
  catch (error) { if (error.code === 'ENOENT') return []; throw error }
}

// A display list can skip a damaged record. A retirement decision cannot.
function references(root) {
  const linked = new Set()
  const experiments = new Set()
  for (const [kind,dir] of [['item',path.join(root,'.research','worklog','items')],['design',path.join(root,'.research','designs')]]) {
    for (const entry of entries(dir)) {
      if (!entry.name.endsWith('.json')) continue
      const row = JSON.parse(fs.readFileSync(path.join(dir,entry.name),'utf8'))
      if (retired[kind].has(row.status)) continue
      if (row.architectures === undefined) continue
      if (!Array.isArray(row.architectures)) throw new Error('Invalid architecture links')
      for (const id of row.architectures) linked.add(sanitizeCardId(id))
    }
  }
  const settings = readExperimentSettings(root)
  for (const entry of entries(path.join(root,'runs'))) {
    if ((!entry.isDirectory() && !entry.isSymbolicLink()) || entry.name.startsWith('.')) continue
    let run
    try { run = JSON.parse(fs.readFileSync(path.join(root,'runs',entry.name,'manifest.json'),'utf8')) }
    catch (error) { if (error.code === 'ENOENT') continue; throw error }
    if (!isOpenRunState(deriveRunState(run,settings)) || run.architectureRefs === undefined) continue
    if (!Array.isArray(run.architectureRefs)) throw new Error('Invalid experiment architecture references')
    for (const ref of run.architectureRefs) {
      const id = sanitizeCardId(ref?.id)
      if (!id) throw new Error('Invalid experiment architecture id')
      experiments.add(id)
    }
  }
  return {linked,experiments}
}

export function removalError(root,id) {
  try {
    const refs = references(root)
    if (refs.linked.has(id) || refs.experiments.has(id)) return `Architecture ${id} is still referenced by active work. Release the links before removal.`
  } catch { return 'Cannot verify architecture references. Check project records before removal.' }
}

function retire(root, ids, trigger) {
  if (!ids.size || !autoArchiveEnabled(root)) return {}
  const archived = [], deferred = [], warnings = []
  let refs
  for (const id of ids) {
    try {
      const card = readArchitectureCard(root,id)
      if (!card || card.archived || card.id !== id) continue
      const cause = trigger ?? card.retirement
      if (!cause) continue // Finishing an experiment alone never retires its design.
      refs ??= references(root)
      if (refs.linked.has(id)) continue
      const pending = refs.experiments.has(id)
      if (!pending || trigger) setArchitectureArchived(root,id,!pending,cause)
      if (pending) deferred.push(id)
      else archived.push(id)
    } catch {
      warnings.push(`Could not safely retire ${id}. Check project records and archive manually if appropriate.`)
    }
  }
  return archived.length || deferred.length || warnings.length ? {architectureOutcome:{archived,deferred,warnings}} : {}
}

export function retireLinks(root, kind, previous, record) {
  const before = Array.isArray(previous?.architectures) ? previous.architectures : []
  const after = record.architectures ?? []
  if (retired[kind].has(previous?.status)) return {}
  const closed = retired[kind].has(record.status)
  const ids = closed ? [...before,...after] : before.filter(id => !after.includes(id))
  return retire(root,new Set(ids),{kind,id:record.id,reason:closed ? record.status : 'superseded'})
}

export function finishPendingArchives(root, refs) {
  if (!Array.isArray(refs)) return {}
  return retire(root,new Set(refs.map(ref => ref?.id).filter(Boolean)))
}
