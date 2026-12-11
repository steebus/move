// Shared helpers for convex-test files (not deployed functions; no exports Convex registers).
import { convexTest } from 'convex-test'
import schema from './schema'

export const modules = import.meta.glob('./**/*.ts')
export const OWNER = 'me@x.com'

/** A test backend with the owner signed in the way Convex Auth does it (user row + subject). */
export async function setup() {
  process.env.ALLOWED_EMAIL = OWNER
  const t = convexTest(schema, modules)
  const userId = await t.run(ctx => ctx.db.insert('users', { email: OWNER }))
  return { t, me: t.withIdentity({ subject: `${userId}|session1` }) }
}

export const bench = {
  name: 'Bench press', notes: '', equipment: 'Barbell', tracks: ['reps', 'weight'] as ('reps' | 'weight')[],
  primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'deltoids'], type: 'compound' as const, pattern: 'push' as const,
}
