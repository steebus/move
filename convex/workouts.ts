import { v } from 'convex/values'
import { ownerMutation, ownerQuery } from './lib/owner'
import { block, goal } from './schema'

const fields = { name: v.string(), notes: v.string(), goal, blocks: v.array(block) }

export const list = ownerQuery({
  args: {},
  handler: async ctx => (await ctx.db.query('workouts').collect()).sort((a, b) => a.name.localeCompare(b.name)),
})
export const get = ownerQuery({ args: { id: v.id('workouts') }, handler: (ctx, { id }) => ctx.db.get(id) })
export const create = ownerMutation({ args: fields, handler: (ctx, w) => ctx.db.insert('workouts', w) })
export const update = ownerMutation({
  args: { id: v.id('workouts'), ...fields },
  handler: (ctx, { id, ...w }) => ctx.db.patch(id, w),
})
export const remove = ownerMutation({ args: { id: v.id('workouts') }, handler: (ctx, { id }) => ctx.db.delete(id) })
export const duplicate = ownerMutation({
  args: { id: v.id('workouts') },
  handler: async (ctx, { id }) => {
    const w = await ctx.db.get(id)
    if (!w) throw new Error('workout not found')
    return ctx.db.insert('workouts', { name: `${w.name} (copy)`, notes: w.notes, goal: w.goal, blocks: w.blocks })
  },
})
