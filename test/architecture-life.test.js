import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as api from '../plugin/index.js'
import { upsertItem, decideItem, saveDesign } from '../plugin/worklog.js'

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'arch-life-'))
  t.after(() => fs.rmSync(root,{recursive:true,force:true}))
  for (const id of ['old','new']) {
    const card = api.saveArchitectureCard(root,{id,title:id,nodes:[{id:'a',label:'Input'}],edges:[]})
    assert.equal(card.error,undefined)
  }
  const update = (args = {}) => {
    const result = upsertItem(root,{id:'t-a',title:'Study',...args})
    assert.equal(result.error,undefined)
    return result
  }
  update({architectures:['old']})
  return {root,update,card:()=>api.readArchitectureCard(root,'old')}
}

test('closing the last linked item archives once, preserves content and respects manual restore', t => {
  const {root,update,card} = project(t)
  const original = card()
  update({id:'t-b',architectures:['old']})
  update({status:'canceled',reason:'rejected'})
  assert.equal(card().archived,false)
  update({id:'t-b',status:'canceled'})
  assert.equal(card().archived,true)
  assert.equal(card().version,original.version)
  assert.deepEqual(card().nodes,original.nodes)
  api.setArchitectureArchived(root,'old',false)
  update({id:'t-b',summary:'later edit'})
  assert.equal(card().archived,false)
})

test('return for revision keeps the card, panel acceptance archives it', t => {
  const {root,update,card} = project(t)
  update({status:'in_progress'})
  const review = () => update({status:'in_review',evidence:['log'],summary:'ok',base:'a',head:'b',next:'review'})
  review()
  assert.equal(decideItem(root,{id:'t-a',decision:'return',reason:'revise'}).error,undefined)
  assert.equal(card().archived,false)
  review()
  assert.equal(decideItem(root,{id:'t-a',decision:'accept'}).error,undefined)
  assert.equal(card().archived,true)
})

test('a replacement retires only the removed graph after the design also retires', t => {
  const {root,update,card} = project(t)
  saveDesign(root,{id:'d',title:'Study',architectures:['old']})
  update({architectures:['new']})
  assert.equal(card().archived,false)
  saveDesign(root,{id:'d',status:'superseded'})
  assert.equal(card().archived,true)
  assert.equal(api.readArchitectureCard(root,'new').archived,false)
})

test('auto archive is on by default and can be disabled per project', t => {
  const {root,update,card} = project(t)
  assert.equal(api.buildPanelState(root).autoArchiveArchitectures,true)
  api.setAutoArchive(root,false)
  update({status:'canceled'})
  assert.equal(api.buildPanelState(root).autoArchiveArchitectures,false)
  assert.equal(card().archived,false)
})

test('retiring a design must not retire a successor introduced in the same patch', t => {
  const {root,update} = project(t)
  saveDesign(root,{id:'d',title:'Study',architectures:['old']})
  assert.match(saveDesign(root,{id:'d',status:'superseded',architectures:['new']}).error,/successor/)
  assert.equal(api.readArchitectureCard(root,'new').archived,false)
  update({architectures:['new']})
  saveDesign(root,{id:'d',status:'rejected'})
  assert.match(saveDesign(root,{id:'d',status:'active'}).error,/restore/i)
  assert.match(upsertItem(root,{id:'t-a',architectures:['new','old']}).error,/restore/i)
})

test('retirement fails safe on unreadable references and invalid replacements', t => {
  const {root,update,card} = project(t)
  assert.ok(upsertItem(root,{id:'t-a',architectures:['typo']}).error)
  fs.writeFileSync(path.join(root,'.research','worklog','items','broken.json'),'{')
  assert.equal(update({status:'canceled'}).architectureOutcome.warnings.length,1)
  assert.equal(card().archived,false)
})

test('a queued experiment defers retirement until the last reference is released', t => {
  const {root,update,card} = project(t)
  for (const id of ['one','two']) {
    const dir = path.join(root,'runs',id)
    fs.mkdirSync(dir,{recursive:true})
    fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify({state:'approved',architectureRefs:[{id:'old',version:1}]}))
  }
  update({architectures:['new']})
  assert.equal(card().archived,false)
  api.setRunApproval(root,'one','rejected')
  assert.equal(card().archived,false)
  api.finishRun(root,{run:'two',state:'stopped',reason:'not needed'})
  assert.equal(card().archived,true)
})
