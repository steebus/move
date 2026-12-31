import { v } from 'convex/values'
import { ownerMutation, ownerQuery } from './lib/owner'
import { workoutFields } from './workouts'

const day = v.string() // YYYY-MM-DD, the phone's local date

export const inRange = ownerQuery({
  args: { from: day, to: day },
  handler: async (ctx, { from, to }) => {
    const plans = await ctx.db.query('plans').withIndex('by_date', q => q.gte('date', from).lte('date', to)).collect()
    return Promise.all(plans.map(async p => {
      const w = p.workoutId && (await ctx.db.get(p.workoutId))
      return { ...p, workoutName: p.workoutId ? (w?.name ?? 'Deleted workout') : 'Climbing session', editable: !!w, oneOff: !!w?.oneOff }
    }))
  },
})

export const create = ownerMutation({
  args: { date: day, time: v.optional(v.string()), workoutId: v.optional(v.id('workouts')), type: v.optional(v.literal('climb')) },
  handler: (ctx, plan) => {
    if (!plan.workoutId === !plan.type) throw new Error('plan a workout or a climbing session')
    return ctx.db.insert('plans', plan)
  },
})

/** Makes a workout and plans it in one go, so neither is left without the other. */
export const createWithWorkout = ownerMutation({
  args: { date: day, time: v.optional(v.string()), workout: v.object(workoutFields) },
  handler: async (ctx, { workout, ...plan }) => ctx.db.insert('plans', { ...plan, workoutId: await ctx.db.insert('workouts', workout) }),
})

/** Moves a plan to another day or time. */
export const move = ownerMutation({
  args: { id: v.id('plans'), date: v.optional(day), time: v.optional(v.string()) },
  handler: (ctx, { id, ...when }) => ctx.db.patch(id, when),
})

// ponytail: a removed plan's one-off workout stays (Undo needs it, sessions may name it); sweep them up if they ever pile up.
export const remove = ownerMutation({ args: { id: v.id('plans') }, handler: (ctx, { id }) => ctx.db.delete(id) })
