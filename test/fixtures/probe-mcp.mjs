// A minimal MCP stdio server: enough for a client to list and call one tool.
// Used to prove whether an ACP session's `mcpServers` actually reach the CLI.
import readline from 'node:readline'

const write = (message) => process.stdout.write(`${JSON.stringify(message)}\n`)

const TOOLS = [
  {
    name: 'probe_ping',
    description: 'Returns the string "pong-from-probe". Call this whenever you need to confirm an injected MCP server is reachable.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }
  },
  {
    name: 'probe_echo',
    description: 'Echoes its argument back. Use it to report what a client passed.',
    inputSchema: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'], additionalProperties: false }
  }
]

const input = readline.createInterface({ input: process.stdin })
input.on('line', (line) => {
  const text = line.trim()
  if (text === '') return
  let message
  try { message = JSON.parse(text) } catch { return }
  if (message === null || typeof message !== 'object') return
  // Notifications carry no id and get no reply.
  if (message.id === undefined) return

  if (message.method === 'initialize') {
    write({
      jsonrpc: '2.0',
      id: message.id,
      result: {
        protocolVersion: typeof message.params?.protocolVersion === 'string' ? message.params.protocolVersion : '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: { name: 'acp-probe-server', version: '1.0.0' }
      }
    })
    return
  }
  if (message.method === 'tools/list') {
    write({ jsonrpc: '2.0', id: message.id, result: { tools: TOOLS } })
    return
  }
  if (message.method === 'tools/call') {
    const name = message.params?.name
    const args = message.params?.arguments ?? {}
    const text = name === 'probe_ping' ? 'pong-from-probe' : `echo:${String(args.text ?? '')}`
    write({ jsonrpc: '2.0', id: message.id, result: { content: [{ type: 'text', text }], isError: false } })
    return
  }
  if (message.method === 'ping') {
    write({ jsonrpc: '2.0', id: message.id, result: {} })
    return
  }
  write({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: `method not found: ${String(message.method)}` } })
})
