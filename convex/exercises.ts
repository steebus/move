import { v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import { type Block, exerciseFields } from './schema'
import { ownerMutation, ownerQuery } from './lib/owner'

export const list = ownerQuery({
  args: {},
  handler: async ctx =>
    (await ctx.db.query('exercises').withIndex('by_name').collect()).filter(e => !e.archived),
})

export const get = ownerQuery({ args: { id: v.id('exercises') }, handler: (ctx, { id }) => ctx.db.get(id) })

export const create = ownerMutation({
  args: exerciseFields,
  handler: (ctx, fields) => ctx.db.insert('exercises', { ...fields, archived: false }),
})

export const update = ownerMutation({
  args: { id: v.id('exercises'), ...exerciseFields },
  handler: async (ctx, { id, ...fields }) => ctx.db.patch(id, fields),
})

const usesExercise = (blocks: Block[], id: Id<'exercises'>) => blocks.some(b => b.exercises.some(e => e.exerciseId === id))

/** Deletes an unused exercise. One with logged sets, or in a workout or a session, is archived so nothing breaks. */
export const remove = ownerMutation({
  args: { id: v.id('exercises') },
  handler: async (ctx, { id }) => {
    const used =
      (await ctx.db.query('sets').withIndex('by_exercise_completedAt', q => q.eq('exerciseId', id)).first()) ||
      (await ctx.db.query('workouts').collect()).some(w => usesExercise(w.blocks, id)) ||
      (await ctx.db.query('sessions').collect()).some(s => usesExercise(s.blocks, id))
    if (used) await ctx.db.patch(id, { archived: true })
    else await ctx.db.delete(id)
  },
})

/** Every logged set for the exercise, newest first, with its session's start time. */
export const history = ownerQuery({
  args: { id: v.id('exercises') },
  handler: async (ctx, { id }) => {
    const sets = await ctx.db.query('sets').withIndex('by_exercise_completedAt', q => q.eq('exerciseId', id)).order('desc').collect()
    const starts = new Map<string, number>()
    for (const s of sets) {
      if (!starts.has(s.sessionId)) starts.set(s.sessionId, (await ctx.db.get(s.sessionId))?.startedAt ?? s.completedAt)
    }
    return sets.map(s => ({ ...s, startedAt: starts.get(s.sessionId)! }))
  },
})

/** Exercises by id, archived included (sessions and workouts can reference archived ones). */
export const many = ownerQuery({
  args: { ids: v.array(v.id('exercises')) },
  handler: async (ctx, { ids }) => (await Promise.all(ids.map(id => ctx.db.get(id)))).filter(e => e !== null),
})
