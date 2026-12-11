import { internalMutation } from './_generated/server'
import { SEED_EXERCISES } from './seedData'

/** Fills an empty library with the starter exercises. Run once: npx convex run seed:seedExercises */
export const seedExercises = internalMutation({
  args: {},
  handler: async ctx => {
    if (await ctx.db.query('exercises').first()) return
    for (const e of SEED_EXERCISES) await ctx.db.insert('exercises', { notes: '', ...e, archived: false })
  },
})
