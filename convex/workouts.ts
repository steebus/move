import { v } from 'convex/values'
import { kinds } from './lib/activity'
import { ownerMutation, ownerQuery } from './lib/owner'
import { activityKind, block, goal } from './schema'

export const workoutFields = { name: v.string(), notes: v.string(), goal, blocks: v.array(block), kind: v.optional(activityKind), restBetweenBlocksSec: v.optional(v.number()), oneOff: v.optional(v.boolean()) }

/** Every saved workout (not one-offs) with its kind (as saved, else worked out from its exercises), by name. */
export const list = ownerQuery({
  args: {},
  handler: async ctx => {
    const { ofWorkout } = await kinds(ctx)
    return (await ctx.db.query('workouts').collect())
      .filter(w => !w.oneOff)
      .map(w => ({ ...w, kind: ofWorkout(w) }))
      .sort((a, b) => a.name.localeCompare(b.name))
  },
})
export const get = ownerQuery({
  args: { id: v.id('workouts') },
  handler: async (ctx, { id }) => {
    const w = await ctx.db.get(id)
    return w && { ...w, kind: (await kinds(ctx)).ofWorkout(w) }
  },
})
export const create = ownerMutation({ args: workoutFields, handler: (ctx, w) => ctx.db.insert('workouts', w) })
export const update = ownerMutation({
  args: { id: v.id('workouts'), ...workoutFields },
  handler: (ctx, { id, ...w }) => ctx.db.patch(id, w),
})
export const setFavourite = ownerMutation({
  args: { id: v.id('workouts'), favourite: v.boolean() },
  handler: (ctx, { id, favourite }) => ctx.db.patch(id, { favourite }),
})
/** Moves a one-off into your saved activities. */
export const keep = ownerMutation({ args: { id: v.id('workouts') }, handler: (ctx, { id }) => ctx.db.patch(id, { oneOff: false }) })
export const remove = ownerMutation({ args: { id: v.id('workouts') }, handler: (ctx, { id }) => ctx.db.delete(id) })
export const duplicate = ownerMutation({
  args: { id: v.id('workouts') },
  handler: async (ctx, { id }) => {
    const w = await ctx.db.get(id)
    if (!w) throw new Error('workout not found')
    return ctx.db.insert('workouts', { name: `${w.name} (copy)`, notes: w.notes, goal: w.goal, blocks: w.blocks, kind: w.kind })
  },
})

/** Per workout: when it was last done and how many times (finished sessions started from it). */
export const usage = ownerQuery({
  args: {},
  handler: async ctx => {
    const out: Record<string, { last?: number; times: number }> = {}
    for (const s of await ctx.db.query('sessions').withIndex('by_startedAt').collect()) {
      if (!s.workoutId || s.endedAt === undefined) continue
      const u = (out[s.workoutId] ??= { times: 0 })
      u.times++
      u.last = Math.max(u.last ?? 0, s.startedAt)
    }
    return out
  },
})
