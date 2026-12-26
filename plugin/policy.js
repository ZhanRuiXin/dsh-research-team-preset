import fs from 'node:fs'
import path from 'node:path'

const fields = ['objective', 'constraints', 'resource', 'queueDepth']
const file = root => path.join(root, '.research', 'pipeline-policy.json')

function validate(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return 'invalid project policy'
  if (!Number.isSafeInteger(data.queueDepth) || data.queueDepth < 0 || data.queueDepth > 100) return 'queueDepth must be an integer from 0 to 100'
  for (const key of ['objective','constraints','resource']) {
    if (typeof data[key] !== 'string' || data[key].length > (key === 'resource' ? 100 : 2000)) return `invalid policy ${key}`
  }
  if (!Number.isSafeInteger(data.revision) || data.revision < 1) return 'invalid policy revision'
}

export function readPolicy(root) {
  try {
    const value = JSON.parse(fs.readFileSync(file(root), 'utf8'))
    const error = validate(value)
    if (error) return { error }
    const { revision, objective, constraints, resource, queueDepth } = value
    return { revision, objective, constraints, resource, queueDepth }
  } catch (err) {
    return err.code === 'ENOENT' ? {} : { error: 'Cannot read project policy. Recover it before changing the queue.' }
  }
}

export function setPolicy(root, input) {
  const previous = readPolicy(root)
  if (previous.error) return previous
  const policy = { objective: '', constraints: '', resource: '', queueDepth: 2, ...previous, revision: (previous.revision ?? 0) + 1 }
  for (const key of fields) {
    if (input[key] !== undefined) policy[key] = typeof input[key] === 'string' ? input[key].trim() : input[key]
  }
  const error = validate(policy)
  if (error) return { error }
  if ((input.revision ?? 0) !== policy.revision - 1) return { error: 'Policy revision changed; read policy again and preserve existing user requirements.' }
  const target = file(root)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const temp = `${target}.${process.pid}.tmp`
  fs.writeFileSync(temp, JSON.stringify(policy, null, 2) + '\n')
  fs.renameSync(temp, target)
  return { policy }
}

export function policyRequest(root, input, lead, denied = 'Only the research Lead can record user requirements.') {
  if (!fields.some(key => input[key] !== undefined)) return { policy: readPolicy(root) }
  return lead ? setPolicy(root, input) : { error: denied }
}

export const checks = ['codeReady', 'configReady', 'launcherReady', 'reviewReady']
const sources = ['estimate', 'user', 'environment']
const stages = ['fit', 'score', 'pretrain', 'check', 'other']
const kinds = ['single', 'ensemble', 'control', 'other']
const stopKinds = ['budget', 'scientific', 'fault', 'user']
const text = (description) => ({type:'string', description})
export const pipelineParams = {
  reconcile: {type:'boolean',description:'start only: record a previously launched process after a queue race; requires actual startedAt and launch evidence. Not permission to launch.'},
  revision: {type:'integer', description:'policy: current revision required for updates.'},
  objective: text('policy: user objective, not a project milestone.'),
  constraints: text('policy: user constraints, exclusions, comparison protocol and stopping conditions.'),
  queueDepth: {type:'integer', minimum:0, maximum:100, description:'policy: desired ready successors, excluding running jobs.'},
  resource: text('policy/register: exclusive resource key, e.g. gpu:0. Use the same name across runs.'),
  priority: {type:'integer', description:'register: higher first.'},
  dependsOn: {type:'array',items:{type:'string'},description:'register: IDs of existing runs that must complete first.'},
  candidate: text('register: unique model ID shared by fit and score.'),
  stage: {type:'string',enum:stages}, modelKind:{type:'string',enum:kinds},
  budgetSource:{type:'string',enum:sources,description:'register: default estimate; never make an ETA a hard limit.'},
  budgetEvidence:text('register: explicit user instruction or external quota reference for a hard limit.'),
  hardLimitSeconds:{type:'integer',minimum:1,description:'register: documented per-run wall clock limit only, never an estimate.'},
  owner:text('register/prepare: owner of next action.'), blocker:text('register/prepare: outstanding blocker, empty to clear.'),
  eta:text('register/prepare: revised completion estimate; never a timeout.'),
  ...Object.fromEntries(checks.map(key => [key,{type:'boolean',description:'prepare: confirmed complete or not required.'}])),
  stopKind:{type:'string',enum:stopKinds,description:'check_stop/finish: basis for stopping.'}
}

export function registration(input, policy) {
  if (policy.error) return policy
  const { budgetSource='estimate', stage='other', modelKind='other', priority=0, dependsOn=[], hardLimitSeconds } = input
  if (!sources.includes(budgetSource) || !stages.includes(stage) || !kinds.includes(modelKind) || !Number.isSafeInteger(priority)) return {error:'Invalid budgetSource, stage, modelKind or priority'}
  const resource = String(input.resource ?? '').trim() || policy.resource || ''
  const budgetEvidence = String(input.budgetEvidence ?? '').trim()
  if (budgetSource !== 'estimate' && (!budgetEvidence || !String(input.budget ?? '').trim())) return {error:'A hard budget needs budget and budgetEvidence'}
  if (hardLimitSeconds !== undefined && (budgetSource === 'estimate' || !Number.isSafeInteger(hardLimitSeconds) || hardLimitSeconds <= 0)) return {error:'hardLimitSeconds requires a documented user or environment limit'}
  if (!Array.isArray(dependsOn) || (dependsOn.length && !resource)) return {error:'dependsOn requires a resource and a list of existing runs'}
  return { resource, priority, dependsOn:[...new Set(dependsOn)], candidate:String(input.candidate ?? '').trim(), stage, modelKind, budgetSource, budgetEvidence, hardLimitSeconds, prepared:false, owner:input.owner ?? '', blocker:input.blocker ?? '', eta:input.eta ?? '' }
}

export function stopAssessment(run, input, now = Date.now()) {
  if (!stopKinds.includes(input.stopKind) || !String(input.reason ?? '').trim() || !String(input.evidence ?? '').trim()) return {error:'Provide stopKind, reason and evidence before stopping.'}
  if (input.stopKind === 'budget') {
    if (!['user','environment'].includes(run.budgetSource) || !run.budgetEvidence?.trim()) return {error:'An estimate cannot authorize a stop. Update ETA and continue.'}
    if (!Number.isSafeInteger(run.hardLimitSeconds) || run.hardLimitSeconds <= 0 || !Number.isFinite(Date.parse(run.startedAt)) || now-Date.parse(run.startedAt) < run.hardLimitSeconds * 1000) return {error:'No verified elapsed hard limit. A predicted overrun is not exhaustion.'}
  }
  if (input.stopKind === 'scientific' && !run.decisionRule?.trim()) return {error:'Scientific stop requires a pre-registered rule.'}
  return { allowed:true, stopKind:input.stopKind }
}
