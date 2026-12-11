import { v } from 'convex/values'
import { ownerMutation, ownerQuery } from './lib/owner'

const day = v.string() // YYYY-MM-DD, the phone's local date

export const inRange = ownerQuery({
  args: { from: day, to: day },
  handler: async (ctx, { from, to }) => {
    const plans = await ctx.db.query('plans').withIndex('by_date', q => q.gte('date', from).lte('date', to)).collect()
    return Promise.all(plans.map(async p => ({ ...p, workoutName: (await ctx.db.get(p.workoutId))?.name ?? 'Deleted workout' })))
  },
})

export const create = ownerMutation({
  args: { date: day, time: v.optional(v.string()), workoutId: v.id('workouts') },
  handler: (ctx, plan) => ctx.db.insert('plans', plan),
})

export const remove = ownerMutation({ args: { id: v.id('plans') }, handler: (ctx, { id }) => ctx.db.delete(id) })
