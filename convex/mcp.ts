import { ConvexError, v } from 'convex/values'
import { version } from '../package.json'
import { internal } from './_generated/api'
import { httpAction, internalQuery } from './_generated/server'
import { jsonSchema, problem } from './lib/args'
import { INSTRUCTIONS, present, TOOLS } from './lib/mcpTools'
import { agentOf, findAgent } from './lib/owner'

// The MCP server, over Streamable HTTP without sessions: each POST is one JSON-RPC message and one JSON reply.
// Tools are in convex/lib/mcpTools.ts; signing in is convex/oauth.ts.
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26']

const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })
const failure = (id: unknown, code: number, message: string, status = 200) => reply({ jsonrpc: '2.0', id: id ?? null, error: { code, message } }, status)

export const notAllowed = httpAction(async () => new Response(null, { status: 405, headers: { Allow: 'POST' } }))

/** The time zone of a connected agent; null once it's disconnected. */
export const zoneOf = internalQuery({ args: { agentId: v.string() }, handler: async (ctx, { agentId }) => (await findAgent(ctx, agentId))?.zone ?? null })

const listed = Object.entries(TOOLS).map(([name, t]) => ({
  name, title: t.title, description: t.description, inputSchema: jsonSchema(v.object(t.args)),
  annotations: { title: t.title, readOnlyHint: t.does === 'read', destructiveHint: t.does === 'delete' || t.does === 'edit', openWorldHint: false },
}))

const messageOf = (e: unknown) => e instanceof ConvexError ? (typeof e.data === 'string' ? e.data : JSON.stringify(e.data)) : e instanceof Error ? e.message : String(e)

export const handle = httpAction(async (ctx, request) => {
  // A token that's expired or not ours can throw here rather than read as signed out.
  const agentId = agentOf(await ctx.auth.getUserIdentity().catch(() => null))
  const zone = agentId === null ? null : await ctx.runQuery(internal.mcp.zoneOf, { agentId })
  if (zone === null) {
    const where = `${process.env.CONVEX_SITE_URL}/.well-known/oauth-protected-resource/mcp`
    return reply({ error: 'invalid_token' }, 401, { 'WWW-Authenticate': `Bearer resource_metadata="${where}"` })
  }

  const m = await request.json().catch(() => undefined) as { id?: unknown; method?: unknown; params?: Record<string, unknown> } | undefined
  if (m === undefined) return failure(null, -32700, 'not JSON', 400)
  if (!m || typeof m !== 'object' || Array.isArray(m)) return failure(null, -32600, 'one JSON-RPC message at a time', 400)
  if (typeof m.method !== 'string' || m.id === undefined) return new Response(null, { status: 202 }) // a notification: nothing to say back

  const ok = (result: unknown) => reply({ jsonrpc: '2.0', id: m.id, result })
  switch (m.method) {
    case 'initialize': return ok({
      protocolVersion: VERSIONS.find(x => x === m.params?.protocolVersion) ?? VERSIONS[0],
      capabilities: { tools: {} }, serverInfo: { name: 'move', title: 'Move', version }, instructions: INSTRUCTIONS,
    })
    case 'ping': return ok({})
    case 'tools/list': return ok({ tools: listed })
    case 'tools/call': {
      const name = String(m.params?.name)
      const tool = Object.hasOwn(TOOLS, name) ? TOOLS[name] : undefined
      if (!tool) return failure(m.id, -32602, `no tool called ${name}`)
      // A tool that fails says so in its result, so the agent can read why and try again.
      const say = (text: string, isError = false) => ok({ content: [{ type: 'text', text }], isError })
      const args = m.params?.arguments ?? {}
      const wrong = problem(v.object(tool.args), args)
      if (wrong) return say(wrong, true)
      try {
        const now = Date.now()
        return say(JSON.stringify(present(await tool.run({ query: ctx.runQuery, mutate: ctx.runMutation, zone, now }, args as never), zone)))
      } catch (e) { return say(messageOf(e), true) }
    }
    default: return failure(m.id, -32601, `no method ${m.method}`)
  }
})
