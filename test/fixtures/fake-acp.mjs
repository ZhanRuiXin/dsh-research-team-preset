#!/usr/bin/env node
/**
 * A minimal Agent Client Protocol server for tests.
 *
 * It speaks just enough of the protocol for `plugin/external.js` to drive a
 * turn: initialize, session/new, session/resume, session/set_config_option,
 * session/prompt. Sessions live in the file named by FAKE_ACP_STATE, so a turn
 * resumed by a second process still remembers the first one — the property the
 * real CLIs rely on.
 *
 * Prompts steer the fixtures:
 *   contains READ  -> emits a read tool call
 *   contains WRITE -> emits an edit tool call and asks for permission first
 * The answer is always `seen: <every prompt of this session, comma separated>`.
 */

import fs from 'node:fs'
import readline from 'node:readline'

const stateFile = process.env.FAKE_ACP_STATE

function load() {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    if (parsed !== null && typeof parsed === 'object' && typeof parsed.sessions === 'object') return parsed
  } catch { /* first run */ }
  return { sessions: {}, counter: 0 }
}

function save() {
  fs.writeFileSync(stateFile, JSON.stringify(state))
}

const state = load()
const waiting = new Map()
const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`)

const configOptions = [
  { id: 'model', name: 'Model', value: 'fake-model' },
  { id: 'reasoning_effort', name: 'Reasoning effort', value: 'medium' }
]

async function prompt(request) {
  const sessionId = request.params?.sessionId
  const memory = state.sessions[sessionId]
  if (memory === undefined) {
    send({ jsonrpc: '2.0', id: request.id, error: { code: -32603, message: `Failed to read session ${sessionId}` } })
    return
  }
  const text = (request.params?.prompt ?? []).map((part) => String(part?.text ?? '')).join(' ')
  memory.push(text)
  save()

  if (text.includes('READ')) {
    send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId, update: { sessionUpdate: 'tool_call', toolCallId: 't1', name: 'read_file', kind: 'read', status: 'pending', title: 'read_file' } } })
    send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId, update: { sessionUpdate: 'tool_call_update', toolCallId: 't1', status: 'completed', rawOutput: 'file body' } } })
  }

  let verdict = ''
  if (text.includes('WRITE')) {
    send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId, update: { sessionUpdate: 'tool_call', toolCallId: 't2', name: 'write_to_file', kind: 'edit', status: 'pending', title: 'write_to_file src/main.js' } } })
    const permissionId = 9001
    send({
      jsonrpc: '2.0',
      id: permissionId,
      method: 'session/request_permission',
      params: {
        sessionId,
        toolCall: { toolCallId: 't2', name: 'write_to_file', kind: 'edit', title: 'write_to_file src/main.js' },
        options: [
          { optionId: 'allow-once', name: 'Allow once', kind: 'allow_once' },
          { optionId: 'reject-once', name: 'Reject', kind: 'reject_once' }
        ]
      }
    })
    const answer = await new Promise((resolve) => waiting.set(permissionId, resolve))
    const optionId = answer?.result?.outcome?.optionId
    verdict = optionId === 'allow-once' ? ' write-allowed' : ' write-refused'
  }

  const body = `seen: ${memory.join(', ')}${verdict}`
  send({ jsonrpc: '2.0', method: 'session/update', params: { sessionId, update: { sessionUpdate: 'agent_message_chunk', content: { type: 'text', text: body } } } })
  send({ jsonrpc: '2.0', id: request.id, result: { stopReason: 'end_turn', usage: { inputTokens: body.length, outputTokens: 1 } } })
}

const input = readline.createInterface({ input: process.stdin })
input.on('line', (line) => {
  const text = line.trim()
  if (text === '') return
  let request
  try { request = JSON.parse(text) } catch { return }
  if (request === null || typeof request !== 'object') return

  if (request.id !== undefined && request.method === undefined) {
    const settle = waiting.get(request.id)
    if (settle !== undefined) {
      waiting.delete(request.id)
      settle(request)
    }
    return
  }

  if (request.method === 'initialize') {
    send({ jsonrpc: '2.0', id: request.id, result: { protocolVersion: 1, agentCapabilities: { sessionCapabilities: { resume: {} } } } })
    return
  }
  if (request.method === 'session/new') {
    state.counter += 1
    const sessionId = `fake-${state.counter}`
    state.sessions[sessionId] = []
    // Record the startup overrides a client sends, so a test can assert that
    // the codex sandbox override reached session/new (and later a resume).
    state.lastNewMeta = request.params?._meta ?? null
    state.lastNewParams = request.params ?? {}
    save()
    send({ jsonrpc: '2.0', id: request.id, result: { sessionId, configOptions } })
    return
  }
  if (request.method === 'session/resume') {
    const sessionId = request.params?.sessionId
    state.lastResumeMeta = request.params?._meta ?? null
    save()
    if (state.sessions[sessionId] === undefined) {
      send({ jsonrpc: '2.0', id: request.id, error: { code: -32603, message: `Failed to read session ${sessionId}` } })
      return
    }
    send({ jsonrpc: '2.0', id: request.id, result: { configOptions } })
    return
  }
  if (request.method === 'session/set_config_option') {
    const option = configOptions.find((entry) => entry.id === request.params?.configId)
    if (option === undefined) {
      send({ jsonrpc: '2.0', id: request.id, error: { code: -32602, message: `unknown config ${String(request.params?.configId)}` } })
      return
    }
    option.value = request.params?.value
    send({ jsonrpc: '2.0', id: request.id, result: {} })
    return
  }
  if (request.method === 'session/prompt') {
    prompt(request).catch((error) => {
      send({ jsonrpc: '2.0', id: request.id, error: { code: -32603, message: String(error?.message ?? error) } })
    })
    return
  }
  if (request.method === 'session/cancel') return
  if (request.id !== undefined) {
    send({ jsonrpc: '2.0', id: request.id, error: { code: -32601, message: `method not supported: ${String(request.method)}` } })
  }
})
