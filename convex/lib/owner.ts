import { getAuthUserId } from '@convex-dev/auth/server'
import { customCtx, customMutation, customQuery } from 'convex-helpers/server/customFunctions'
import { ConvexError } from 'convex/values'
import { mutation, query, type QueryCtx } from '../_generated/server'

// Single-user app on a public URL: only the email in ALLOWED_EMAIL gets in. Convex Auth's token carries just the
// user id, so the email comes from the users row.
async function requireOwner(ctx: Pick<QueryCtx, 'auth' | 'db'>) {
  const userId = await getAuthUserId(ctx)
  const email = userId ? (await ctx.db.get(userId))?.email : undefined
  const allowed = process.env.ALLOWED_EMAIL
  if (!email || !allowed || email.toLowerCase() !== allowed.trim().toLowerCase()) throw new ConvexError('not allowed')
  return {}
}

export const ownerQuery = customQuery(query, customCtx(requireOwner))
export const ownerMutation = customMutation(mutation, customCtx(requireOwner))
