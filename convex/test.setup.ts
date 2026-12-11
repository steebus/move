// Shared helpers for convex-test files (not deployed functions; no exports Convex registers).
import { convexTest } from 'convex-test'
import schema from './schema'

export const modules = import.meta.glob('./**/*.ts')
export const OWNER = 'me@x.com'

export function setup() {
  process.env.ALLOWED_EMAIL = OWNER
  const t = convexTest(schema, modules)
  return { t, me: t.withIdentity({ email: OWNER }) }
}

export const bench = {
  name: 'Bench press', notes: '', equipment: 'Barbell', tracks: ['reps', 'weight'] as ('reps' | 'weight')[],
  primaryMuscles: ['chest'], secondaryMuscles: ['triceps', 'deltoids'], type: 'compound' as const, pattern: 'push' as const,
}
