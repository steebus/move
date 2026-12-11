import { internalMutation } from './_generated/server'
import { ownerMutation, ownerQuery } from './lib/owner'
import type { QueryCtx } from './_generated/server'
import { SEED_EXERCISES } from './seedData'

/** Fills an empty library with the starter exercises. Run once: npx convex run seed:seedExercises */
export const seedExercises = internalMutation({
  args: {},
  handler: async ctx => {
    if (await ctx.db.query('exercises').first()) return
    for (const e of SEED_EXERCISES) await ctx.db.insert('exercises', { ...e, archived: false })
  },
})

// A starter exercise counts as there if any exercise has its name, archived ones included, so one you deleted
// after using it isn't offered back.
async function missing(ctx: QueryCtx) {
  const names = new Set((await ctx.db.query('exercises').collect()).map(e => e.name.toLowerCase()))
  return SEED_EXERCISES.filter(e => !names.has(e.name.toLowerCase()))
}

/** Starter exercises added since the library was seeded (climbing, running), not yet in it. */
export const missingStarters = ownerQuery({
  args: {},
  handler: async ctx => (await missing(ctx)).map(e => e.name),
})

/** Adds them. Safe to run again: it only adds names that aren't there. */
export const addMissingStarters = ownerMutation({
  args: {},
  handler: async ctx => {
    const add = await missing(ctx)
    for (const e of add) await ctx.db.insert('exercises', { ...e, archived: false })
    return add.length
  },
})
