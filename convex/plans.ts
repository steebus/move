import { v } from 'convex/values'
import { ownerMutation, ownerQuery } from './lib/owner'

const day = v.string() // YYYY-MM-DD, the phone's local date

export const inRange = ownerQuery({
  args: { from: day, to: day },
  handler: async (ctx, { from, to }) => {
    const plans = await ctx.db.query('plans').withIndex('by_date', q => q.gte('date', from).lte('date', to)).collect()
    return Promise.all(plans.map(async p => ({ ...p, workoutName: p.workoutId ? ((await ctx.db.get(p.workoutId))?.name ?? 'Deleted workout') : 'Climbing session' })))
  },
})

export const create = ownerMutation({
  args: { date: day, time: v.optional(v.string()), workoutId: v.optional(v.id('workouts')), type: v.optional(v.literal('climb')) },
  handler: (ctx, plan) => {
    if (!plan.workoutId === !plan.type) throw new Error('plan a workout or a climbing session')
    return ctx.db.insert('plans', plan)
  },
})

export const remove = ownerMutation({ args: { id: v.id('plans') }, handler: (ctx, { id }) => ctx.db.delete(id) })
