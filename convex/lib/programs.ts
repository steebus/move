import type { QueryCtx } from '../_generated/server'

/** Sessions done as a program's deload: lighter on purpose, so they say nothing about what you can lift. */
export async function deloadSessions(ctx: QueryCtx) {
  const rows = await ctx.db.query('sessions').filter(q => q.eq(q.field('program.deload'), true)).collect()
  return new Set(rows.map(s => s._id as string))
}
