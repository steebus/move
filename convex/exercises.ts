import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import { type Block, exerciseFields } from './schema'
import { ownerMutation, ownerQuery } from './lib/owner'
import { deloadSessions } from './lib/programs'
import { epley } from '../src/lib/rules'
import { bestOf } from '../src/lib/effort'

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

export const setFavourite = ownerMutation({
  args: { id: v.id('exercises'), favourite: v.boolean() },
  handler: (ctx, { id, favourite }) => ctx.db.patch(id, { favourite }),
})

/** Picks a 3D animation for the exercise; none = back to the match by name. */
export const setAnimation = ownerMutation({
  args: { id: v.id('exercises'), animation: v.optional(v.string()) },
  handler: (ctx, { id, animation }) => ctx.db.patch(id, { animation }),
})

const usesExercise = (blocks: Block[], id: Id<'exercises'>) => blocks.some(b => b.exercises.some(e => e.exerciseId === id))

/** Deletes an unused exercise. One with logged sets, or in a workout or a session, is archived so nothing breaks. */
export const remove = ownerMutation({
  args: { id: v.id('exercises') },
  handler: async (ctx, { id }) => {
    const used =
      (await ctx.db.query('sets').withIndex('by_exercise_completedAt', q => q.eq('exerciseId', id)).first()) ||
      (await ctx.db.query('workouts').collect()).some(w => usesExercise(w.blocks, id)) ||
      (await ctx.db.query('sessions').collect()).some(s => usesExercise(s.blocks, id)) ||
      (await ctx.db.query('programs').collect()).some(p => p.changes.some(c => c.kind === 'swap' && c.to === id))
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

/** Best estimated 1RM per exercise from sets since `from`, for loads in generated workouts. */
/**
 * Per exercise, the best set of its most recent session (by estimated 1RM, else weight, time, distance) and when it was.
 * Feeds the load suggestions in src/lib/load.ts.
 */
// ponytail: scans every set in one query; fine for one person, add a per-exercise "last" table if it slows.
export const lastRecords = ownerQuery({
  args: {},
  handler: async ctx => {
    const out: Record<string, { at: number; weight?: number; reps?: number; time?: number; distance?: number }> = {}
    const session: Record<string, string> = {}
    const light = await deloadSessions(ctx) // a deload isn't what you can do
    const score = (x: { weight?: number; reps?: number; time?: number; distance?: number }) =>
      epley(x.weight ?? 0, x.reps ?? 0) ?? x.weight ?? x.time ?? x.distance ?? 0
    for (const s of await ctx.db.query('sets').withIndex('by_completedAt').order('desc').collect()) {
      if (light.has(s.sessionId)) continue
      const id = s.exerciseId as string
      if (session[id] === undefined) session[id] = s.sessionId
      if (session[id] !== s.sessionId) continue
      const rec = Object.fromEntries(Object.entries({ weight: s.weight, reps: s.reps, time: s.seconds, distance: s.distance }).filter(([, v]) => v != null))
      if (!out[id]) out[id] = { at: s.completedAt, ...rec }
      else if (score(rec) > score(out[id])) out[id] = { at: out[id].at, ...rec }
    }
    return out
  },
})

/**
 * Per exercise: when it was last done, in how many sessions, and its best estimated 1RM (Epley, over sets with a
 * weight and reps). For sorting the library. ponytail: reads every set once; fine for one person.
 */
export const usage = ownerQuery({
  args: {},
  handler: async ctx => {
    const out: Record<string, { last?: number; times: number; e1rm?: number }> = {}
    const seen = new Set<string>()
    for (const s of await ctx.db.query('sets').withIndex('by_completedAt').collect()) {
      const u = (out[s.exerciseId] ??= { times: 0 })
      u.last = Math.max(u.last ?? 0, s.completedAt)
      if (!seen.has(`${s.exerciseId}|${s.sessionId}`)) { seen.add(`${s.exerciseId}|${s.sessionId}`); u.times++ }
      const e = epley(s.weight ?? 0, s.reps ?? 0)
      if (e !== null && e > (u.e1rm ?? 0)) u.e1rm = e
    }
    return out
  },
})

/** Your best on each exercise across everything logged, for load while planning. */
export const bests = ownerQuery({
  args: {},
  handler: async ctx => {
    const by: Record<string, Doc<'sets'>[]> = {}
    for (const s of await ctx.db.query('sets').collect()) (by[s.exerciseId] ??= []).push(s)
    return Object.fromEntries(Object.entries(by).map(([id, sets]) => [id, bestOf(sets)]))
  },
})
