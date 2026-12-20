import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import * as api from '../plugin/index.js'

function project(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'exp-policy-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test('project policy survives reads and rejects invalid or stale changes', t => {
  const root = project(t)
  const data = { resource: 'GPU0', queueDepth: 2, objective: 'AP > .4', constraints: 'single model' }
  assert.equal(api.setPolicy(root, data).policy.revision, 1)
  assert.match(api.setPolicy(root, { queueDepth: -1 }).error, /queueDepth/)
  assert.match(api.setPolicy(root, { queueDepth: 3, revision: 0 }).error, /revision/)
  const panel = api.buildPanelState(root)
  assert.deepEqual(panel.policy, { ...data, revision: 1 })
  assert.equal(panel.runtimeInfo.protocol, 2)
  assert.equal(panel.pipeline.resources[0].gap, 2)
})

test('a launch needs approval, preparation, fulfilled dependencies and a free resource', t => {
  const root = project(t)
  const ready = {codeReady:true, configReady:true, launcherReady:true, reviewReady:true}
  for (const run of ['a','b','c']) {
    api.registerRun(root, { run, resource:'GPU0', dependsOn:run === 'b' ? ['a'] : [] })
    assert.match(api.startRun(root,{run}).error,/approval/)
    api.setRunApproval(root,run,'approved')
    assert.match(api.startRun(root,{run}).error,/prepared/)
    api.prepareRun(root,{run,...ready})
  }
  assert.match(api.startRun(root,{run:'b'}).error,/dependency/)
  assert.equal(api.startRun(root,{run:'a'}).state,'running')
  assert.match(api.startRun(root,{run:'c'}).error,/occupied/)
  api.finishRun(root,{run:'a',state:'completed'})
  assert.equal(api.startRun(root,{run:'b'}).state,'running')
  assert.match(api.prepareRun(root,{run:'b',codeReady:false}).error,/running/)
})

test('estimated runtime cannot authorize killing a run; real exits can still be recorded', t => {
  const root = project(t)
  const run='s'
  assert.match(api.registerRun(root,{run,budgetSource:'user',budget:'600s'}).error,/budgetEvidence/)
  api.registerRun(root,{run,budget:'600s'})
  api.setRunApproval(root,run,'approved')
  api.startRun(root,{run})
  const request={run,stopKind:'budget',reason:'ETA > 600s',evidence:'log:200'}
  assert.match(api.checkStop(root,request).error,/estimate/)
  assert.equal(api.checkStop(root,{...request,stopKind:'fault',reason:'NaN'}).allowed,true)
  assert.equal(api.buildPanelState(root).runs[0].state,'running')
  assert.equal(api.finishRun(root,{...request,state:'stopped'}).state,'stopped')
  assert.match(api.buildPanelState(root).runs[0].stopWarning,/estimate/)
})

test('hard budget requires measured elapsed time, including historical closes', t => {
  const root = project(t)
  const run = 'quota'
  const input = {run,stopKind:'budget',reason:'quota exhausted',evidence:'scheduler receipt'}
  api.registerRun(root,{run,budgetSource:'environment',budget:'600s',hardLimitSeconds:600,budgetEvidence:'scheduler allocation'})
  api.setRunApproval(root,run,'approved')
  api.prepareRun(root,{run,...ready})
  const start = Date.now()-700000
  api.startRun(root,{run,startedAt:new Date(start).toISOString()})
  assert.equal(api.checkStop(root,input).allowed,true)
  assert.match(api.finishRun(root,{...input,state:'stopped',finishedAt:new Date(start+100000).toISOString()}).stopWarning,/elapsed/)
})

test('bad project policy cannot silently lose constraints', t => {
  const root = project(t)
  api.setPolicy(root,{queueDepth:2})
  fs.writeFileSync(path.join(root,'.research','pipeline-policy.json'),'{')
  assert.match(api.registerRun(root,{run:'x'}).error,/policy/)
  assert.match(api.setPolicy(root,{queueDepth:1}).error,/policy/)
})

const ready = {codeReady:true, configReady:true, launcherReady:true, reviewReady:true}
function admit(root,run,priority=0) {
  api.registerRun(root,{run,resource:'gpu',priority})
  api.setRunApproval(root,run,'approved')
  api.prepareRun(root,{run,...ready})
}

test('a non-exclusive job cannot skip readiness or launch with an explicit blocker', t => {
  const root = project(t)
  const run = 'cpu'
  api.registerRun(root,{op:'register',run,blocker:'code broken'})
  api.setRunApproval(root,run,'approved')
  assert.match(api.startRun(root,{run},true).error,/prepared/)
  api.prepareRun(root,{run,blocker:''})
  assert.match(api.startRun(root,{run}).error,/prepared/)
  api.prepareRun(root,{run,...ready})
  assert.equal(api.startRun(root,{run},true).allowed,true)
})

test('a real launch can reconcile a priority race, never via preflight', t => {
  const root = project(t)
  admit(root,'a')
  assert.equal(api.startRun(root,{run:'a'},true).allowed,true)
  const receipt={run:'a',startedAt:new Date().toISOString(),evidence:'launcher receipt',reconcile:true}
  admit(root,'b',2)
  assert.match(api.startRun(root,receipt,true).error,/Not next/)
  assert.match(api.startRun(root,{...receipt,evidence:''}).error,/Not next/)
  assert.match(api.startRun(root,receipt).launchWarning,/Not next/)
  assert.equal(api.buildPanelState(root).pipeline.resources[0].dispatch,'')
})

test('approval inconsistencies and damaged policy never dispatch', t => {
  const root=project(t)
  admit(root,'a')
  admit(root,'b',5)
  const file=path.join(root,'runs','b','manifest.json')
  const stale=JSON.parse(fs.readFileSync(file,'utf8'))
  delete stale.approval
  fs.writeFileSync(file,JSON.stringify(stale))
  const row=api.buildPanelState(root).pipeline.resources[0]
  assert.equal(row.dispatch,'a')
  assert.match(row.blocked[0].reason,/approval/)
  api.setPolicy(root,{resource:'gpu'})
  fs.writeFileSync(path.join(root,'.research','pipeline-policy.json'),'{')
  const invalid=api.buildPanelState(root).pipeline.resources[0]
  assert.equal(invalid.dispatch,'')
  assert.equal(invalid.gap,0)
})

test('retired devices retain timing but do not require fresh jobs',t=>{
  const root=project(t)
  admit(root,'a')
  api.startRun(root,{run:'a'})
  api.finishRun(root,{run:'a',state:'completed'})
  assert.equal(api.buildPanelState(root).pipeline.resources[0].gap,0)
})
