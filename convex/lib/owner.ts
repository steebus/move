import { getAuthUserId } from '@convex-dev/auth/server'
import { customCtx, customMutation, customQuery } from 'convex-helpers/server/customFunctions'
import { ConvexError } from 'convex/values'
import { mutation, query, type QueryCtx } from '../_generated/server'

// Convex Auth's tokens name "userId|sessionId". An agent's (convex/oauth.ts) are the same with "agent:<its id>" as the
// session, so everything you can call, it can, under the same check.
const AGENT = 'agent:'
export const agentSubject = (userId: string, agentId: string) => `${userId}|${AGENT}${agentId}`
/** The agent a request comes from; null = you, in the app. */
export function agentOf(identity: { subject: string } | null): string | null {
  const session = identity?.subject.split('|')[1]
  return session?.startsWith(AGENT) ? session.slice(AGENT.length) : null
}
export async function findAgent(ctx: Pick<QueryCtx, 'db'>, agentId: string) {
  const id = ctx.db.normalizeId('agents', agentId)
  return id && ctx.db.get(id)
}

// Single-user app on a public URL: only the email in ALLOWED_EMAIL gets in. Convex Auth's token carries just the
// user id, so the email comes from the users row.
async function requireOwner(ctx: Pick<QueryCtx, 'auth' | 'db'>) {
  const userId = await getAuthUserId(ctx)
  const email = userId ? (await ctx.db.get(userId))?.email : undefined
  const allowed = process.env.ALLOWED_EMAIL
  if (!email || !allowed || email.toLowerCase() !== allowed.trim().toLowerCase()) throw new ConvexError('not allowed')
  // An agent's token outlives disconnecting it by up to an hour, so its row is checked each time.
  const agentId = agentOf(await ctx.auth.getUserIdentity())
  if (agentId !== null && !(await findAgent(ctx, agentId))) throw new ConvexError('this agent was disconnected')
  return {}
}

export const ownerQuery = customQuery(query, customCtx(requireOwner))
export const ownerMutation = customMutation(mutation, customCtx(requireOwner))
