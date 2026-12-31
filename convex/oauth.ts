import { importPKCS8, SignJWT } from 'jose'
import { ConvexError, v } from 'convex/values'
import { getAuthUserId } from '@convex-dev/auth/server'
import { base64url, clientId as idFor, okRedirect, ownsRedirect, readClient, withParams } from '../src/lib/oauth'
import { toZoned } from '../src/lib/zoned'
import { api, internal } from './_generated/api'
import type { Id } from './_generated/dataModel'
import { action, httpAction, internalMutation, type MutationCtx } from './_generated/server'
import { agentOf, agentSubject, ownerMutation, ownerQuery } from './lib/owner'

// Lets an MCP client (Claude and the like) sign in as you: OAuth 2.1 with PKCE, as the MCP spec asks. The client
// registers, sends you to /connect in the app to approve it, and swaps the code it gets back for tokens.
const CODE_MS = 5 * 60_000
const ACCESS_SEC = 60 * 60
const GRACE_MS = 60_000 // two refreshes at once, or one retried after a dropped reply, isn't a copied token

const site = () => process.env.CONVEX_SITE_URL!
export const mcpUrl = () => `${site()}/mcp`

const hash = async (s: string) => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))))
const secret = () => base64url(crypto.getRandomValues(new Uint8Array(32)))
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } })

export const resourceMetadata = httpAction(async () =>
  json({ resource: mcpUrl(), resource_name: 'Move', authorization_servers: [site()], bearer_methods_supported: ['header'] }))

export const serverMetadata = httpAction(async () => json({
  issuer: site(),
  authorization_endpoint: new URL('/connect', process.env.SITE_URL).toString(),
  token_endpoint: `${site()}/oauth/token`,
  registration_endpoint: `${site()}/oauth/register`,
  response_types_supported: ['code'],
  grant_types_supported: ['authorization_code', 'refresh_token'],
  code_challenge_methods_supported: ['S256'],
  token_endpoint_auth_methods_supported: ['none'],
  authorization_response_iss_parameter_supported: true,
}))

export const register = httpAction(async (_, request) => {
  const body = await request.json().catch(() => null) as { client_name?: unknown; redirect_uris?: unknown } | null
  const redirects = body?.redirect_uris
  if (!Array.isArray(redirects) || !redirects.length || redirects.length > 10 || !redirects.every(r => typeof r === 'string' && r.length < 500 && okRedirect(r))) {
    return json({ error: 'invalid_redirect_uri', error_description: 'redirect_uris must be https, or http on localhost' }, 400)
  }
  const name = typeof body?.client_name === 'string' && body.client_name.trim() ? body.client_name.trim().slice(0, 60) : 'An agent'
  return json({
    client_id: idFor({ name, redirects }), client_name: name, redirect_uris: redirects,
    grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none',
  }, 201)
})

/** You said yes on /connect: returns where to send the browser, with the code in it. */
export const approve = action({ // an action, for real randomness; addAgent below checks it's you
  args: { clientId: v.string(), redirectUri: v.string(), challenge: v.string(), state: v.optional(v.string()), zone: v.string() },
  handler: async (ctx, { state, zone, ...args }): Promise<string> => {
    try { toZoned(Date.now(), zone) } catch { zone = 'UTC' }
    const code = secret()
    await ctx.runMutation(api.oauth.addAgent, { ...args, zone, codeHash: await hash(code) })
    return withParams(args.redirectUri, { code, state, iss: site() })
  },
})

export const addAgent = ownerMutation({
  args: { clientId: v.string(), redirectUri: v.string(), challenge: v.string(), zone: v.string(), codeHash: v.string() },
  handler: async (ctx, { clientId, redirectUri, challenge, zone, codeHash }) => {
    if (agentOf(await ctx.auth.getUserIdentity()) !== null) throw new ConvexError('an agent cannot let another in')
    const client = readClient(clientId)
    if (!client || !ownsRedirect(client, redirectUri)) throw new ConvexError('this request did not come from the agent it names')
    if (!/^[\w-]{43}$/.test(challenge)) throw new ConvexError('the agent did not send a valid PKCE challenge')
    const now = Date.now()
    // Approvals never followed up are swept out here.
    for (const a of await ctx.db.query('agents').collect()) if (a.code && a.code.expires < now) await ctx.db.delete(a._id)
    await ctx.db.insert('agents', {
      userId: (await getAuthUserId(ctx))!, name: client.name, clientId, redirectUri, zone,
      code: { hash: codeHash, challenge, expires: now + CODE_MS }, usedAt: now,
    })
  },
})

async function cutOff(ctx: MutationCtx, id: Id<'agents'>) {
  for (const t of await ctx.db.query('agentTokens').withIndex('by_agent', q => q.eq('agentId', id)).collect()) await ctx.db.delete(t._id)
  if (await ctx.db.get(id)) await ctx.db.delete(id)
}

/** Agents you've let in, and the address to give a new one. */
export const agents = ownerQuery({
  args: {},
  handler: async ctx => ({
    url: mcpUrl(),
    agents: (await ctx.db.query('agents').order('desc').collect()).filter(a => !a.code).map(a => ({ _id: a._id, name: a.name, redirectUri: a.redirectUri, addedAt: a._creationTime, usedAt: a.usedAt })),
  }),
})

/** Cuts an agent off at once: its tokens stop working, access ones included (convex/lib/owner.ts). */
export const disconnect = ownerMutation({ args: { id: v.id('agents') }, handler: (ctx, { id }) => cutOff(ctx, id) })

/** Swaps a code for a first refresh token. A code works once, whether or not the rest of the request is right. */
export const redeem = internalMutation({
  args: { codeHash: v.string(), challenge: v.string(), clientId: v.string(), redirectUri: v.string(), refreshHash: v.string() },
  handler: async (ctx, a) => {
    const agent = await ctx.db.query('agents').withIndex('by_code', q => q.eq('code.hash', a.codeHash)).unique()
    if (!agent?.code) return null
    if (agent.code.expires < Date.now() || agent.code.challenge !== a.challenge || agent.clientId !== a.clientId || agent.redirectUri !== a.redirectUri) {
      await ctx.db.delete(agent._id)
      return null
    }
    // Connecting again replaces the old connection.
    for (const old of await ctx.db.query('agents').collect()) {
      if (old._id !== agent._id && !old.code && old.clientId === a.clientId && old.redirectUri === a.redirectUri) await cutOff(ctx, old._id)
    }
    await ctx.db.patch(agent._id, { code: undefined, usedAt: Date.now() })
    await ctx.db.insert('agentTokens', { agentId: agent._id, hash: a.refreshHash })
    return { userId: agent.userId, agentId: agent._id }
  },
})

export const refresh = internalMutation({
  args: { hash: v.string(), clientId: v.string(), refreshHash: v.string() },
  handler: async (ctx, a) => {
    const now = Date.now()
    const token = await ctx.db.query('agentTokens').withIndex('by_hash', q => q.eq('hash', a.hash)).unique()
    const agent = token && await ctx.db.get(token.agentId)
    if (!token || !agent || agent.clientId !== a.clientId) return null
    if (token.usedAt !== undefined && token.usedAt < now - GRACE_MS) {
      await cutOff(ctx, agent._id)
      return null
    }
    if (token.usedAt === undefined) await ctx.db.patch(token._id, { usedAt: now })
    for (const t of await ctx.db.query('agentTokens').withIndex('by_agent', q => q.eq('agentId', agent._id)).collect()) {
      if (t.usedAt !== undefined && t.usedAt < now - 30 * 86_400_000) await ctx.db.delete(t._id)
    }
    await ctx.db.insert('agentTokens', { agentId: agent._id, hash: a.refreshHash })
    await ctx.db.patch(agent._id, { usedAt: now })
    return { userId: agent.userId, agentId: agent._id }
  },
})

/** An access token Convex accepts like one of Convex Auth's own, signed with the same key. */
async function accessToken(userId: string, agentId: string) {
  return new SignJWT({}).setProtectedHeader({ alg: 'RS256' }).setSubject(agentSubject(userId, agentId)).setIssuer(site())
    .setAudience('convex').setIssuedAt().setExpirationTime(`${ACCESS_SEC}s`).sign(await importPKCS8(process.env.JWT_PRIVATE_KEY!, 'RS256'))
}

export const token = httpAction(async (ctx, request) => {
  const form = new URLSearchParams(await request.text())
  const get = (k: string) => form.get(k) ?? ''
  const refreshToken = secret()
  const refreshHash = await hash(refreshToken)
  const grant = get('grant_type')
  if (grant !== 'authorization_code' && grant !== 'refresh_token') return json({ error: 'unsupported_grant_type' }, 400)
  const who: { userId: string; agentId: string } | null = grant === 'refresh_token'
    ? await ctx.runMutation(internal.oauth.refresh, { hash: await hash(get('refresh_token')), clientId: get('client_id'), refreshHash })
    : await ctx.runMutation(internal.oauth.redeem, {
      codeHash: await hash(get('code')), challenge: await hash(get('code_verifier')), clientId: get('client_id'), redirectUri: get('redirect_uri'), refreshHash,
    })
  if (!who) return json({ error: 'invalid_grant' }, 400)
  return json({ access_token: await accessToken(who.userId, who.agentId), token_type: 'Bearer', expires_in: ACCESS_SEC, refresh_token: refreshToken })
})
