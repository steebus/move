import { paginationOptsValidator } from 'convex/server'
import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { ConvexError } from 'convex/values'
import { kinds } from './lib/activity'
import { ownerMutation, ownerQuery } from './lib/owner'
import { newBests } from '../src/lib/rules'
import { summary as climbSummary } from '../src/lib/climb'
import { setsFromBlocks } from '../src/lib/pastLog'
import { activityKind, block, setValues } from './schema'

/** What a session is called in lists: its workout's name, or "Run 5.2 km". */
async function nameOf(ctx: QueryCtx, s: Doc<'sessions'>) {
  if (s.type === 'climb') {
    const c = climbSummary(s.climb?.problems ?? [])
    const parts = [c.firsts && `${c.firsts} first ${c.firsts === 1 ? 'top' : 'tops'}`, c.hardest && `hardest ${c.hardest}`].filter(Boolean)
    return parts.length ? `Climbing · ${parts.join(', ')}` : 'Climbing'
  }
  if (s.type === 'run') return `Run ${Math.round((s.run?.distanceM ?? 0) / 100) / 10} km`
  return s.workoutId ? ((await ctx.db.get(s.workoutId))?.name ?? 'Workout') : 'Workout'
}

export const start = ownerMutation({
  args: { workoutId: v.optional(v.id('workouts')), blocks: v.array(block), startedAt: v.number() },
  handler: (ctx, args) => ctx.db.insert('sessions', { type: 'strength', ...args }),
})

/** A workout done on a past day, logged after the fact: a finished session with the sets its targets describe. */
export const logPast = ownerMutation({
  args: { workoutId: v.id('workouts'), startedAt: v.number(), durationMin: v.number() },
  handler: async (ctx, { workoutId, startedAt, durationMin }) => {
    const w = await ctx.db.get(workoutId)
    if (!w) throw new ConvexError('workout not found')
    const endedAt = startedAt + durationMin * 60_000
    const id = await ctx.db.insert('sessions', { type: 'strength', workoutId, blocks: w.blocks, startedAt, endedAt })
    const sets = setsFromBlocks(w.blocks)
    for (const [i, s] of sets.entries()) {
      await ctx.db.insert('sets', {
        ...s, exerciseId: s.exerciseId as Id<'exercises'>, sessionId: id, clientId: `past-${id}-${i}`,
        completedAt: startedAt + Math.round(((i + 1) / sets.length) * (endedAt - startedAt - 1)),
      })
    }
    return id
  },
})

/** Idempotent on clientId, so a retried write after a dropped connection can't duplicate a set. */
export const logSet = ownerMutation({
  args: {
    clientId: v.string(),
    sessionId: v.id('sessions'),
    exerciseId: v.id('exercises'),
    blockIndex: v.number(),
    round: v.number(),
    ...setValues,
    toFailure: v.boolean(),
    completedAt: v.number(),
  },
  handler: async (ctx, args) => {
    await mustExist(ctx, args.sessionId)
    const existing = await ctx.db.query('sets').withIndex('by_clientId', q => q.eq('clientId', args.clientId)).first()
    return existing?._id ?? ctx.db.insert('sets', args)
  },
})

export const updateSet = ownerMutation({
  args: { id: v.id('sets'), ...setValues, toFailure: v.optional(v.boolean()) },
  handler: (ctx, { id, ...patch }) => ctx.db.patch(id, patch),
})

export const deleteSet = ownerMutation({ args: { id: v.id('sets') }, handler: (ctx, { id }) => ctx.db.delete(id) })

export const updateBlocks = ownerMutation({
  args: { id: v.id('sessions'), blocks: v.array(block) },
  handler: async (ctx, { id, blocks }) => {
    await mustExist(ctx, id)
    await ctx.db.patch(id, { blocks })
  },
})

export const finish = ownerMutation({
  args: { id: v.id('sessions'), endedAt: v.number(), feeling: v.optional(v.number()), note: v.optional(v.string()) },
  handler: async (ctx, { id, ...patch }) => {
    await mustExist(ctx, id)
    await ctx.db.patch(id, patch)
  },
})

export const update = ownerMutation({
  args: { id: v.id('sessions'), feeling: v.optional(v.number()), note: v.optional(v.string()) },
  handler: (ctx, { id, ...patch }) => ctx.db.patch(id, patch),
})

async function mustExist(ctx: QueryCtx, id: Id<'sessions'>) {
  const s = await ctx.db.get(id)
  if (!s) throw new ConvexError('session not found')
  return s
}

const setsOf = (ctx: QueryCtx, sessionId: Id<'sessions'>) =>
  ctx.db.query('sets').withIndex('by_session', q => q.eq('sessionId', sessionId)).collect()

export const remove = ownerMutation({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    const session = await mustExist(ctx, id)
    if (!session.endedAt) throw new ConvexError('workout in progress: finish it first')
    for (const s of await setsOf(ctx, id)) await ctx.db.delete(s._id)
    await ctx.db.delete(id)
  },
})

/**
 * Finished sessions, newest first, each with its activity kind. With `kind`, only that kind: filtered within each
 * page, so a page can come back short. ponytail: fine for one person's log; store the kind on sessions if it drags.
 */
export const list = ownerQuery({
  args: { paginationOpts: paginationOptsValidator, kind: v.optional(activityKind) },
  handler: async (ctx, { paginationOpts, kind }) => {
    const page = await ctx.db.query('sessions').withIndex('by_startedAt').order('desc')
      .filter(q => q.neq(q.field('endedAt'), undefined)) // workouts in progress live in the coach, not history
      .paginate(paginationOpts)
    const { ofSession } = await kinds(ctx)
    const rows = await Promise.all(
      page.page.map(async s => ({
        ...s,
        kind: await ofSession(s),
        workoutName: await nameOf(ctx, s),
        setCount: (await setsOf(ctx, s._id)).length,
      })),
    )
    return { ...page, page: kind ? rows.filter(r => r.kind === kind) : rows }
  },
})

/** Finished sessions that started in [from, to] (ms), for the calendar. */
export const inRange = ownerQuery({
  args: { from: v.number(), to: v.number() },
  handler: async (ctx, { from, to }) => {
    const rows = await ctx.db.query('sessions').withIndex('by_startedAt', q => q.gte('startedAt', from).lte('startedAt', to)).collect()
    const { ofSession } = await kinds(ctx)
    return Promise.all(rows.filter(s => s.endedAt !== undefined).map(async s => ({
      _id: s._id, startedAt: s.startedAt, endedAt: s.endedAt, workoutId: s.workoutId, feeling: s.feeling,
      type: s.type, kind: await ofSession(s), workoutName: await nameOf(ctx, s),
    })))
  },
})

export const get = ownerQuery({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    const session = await ctx.db.get(id)
    if (!session) return null
    const sets = (await setsOf(ctx, id)).sort((a, b) => a.completedAt - b.completedAt)
    const names: Record<string, string> = {}
    for (const s of sets) names[s.exerciseId] ??= (await ctx.db.get(s.exerciseId))?.name ?? 'Exercise'
    return { session, sets, names }
  },
})

/** For the heatmap. */
export const setsSince = ownerQuery({
  args: { from: v.number() },
  handler: async (ctx, { from }) =>
    (await ctx.db.query('sets').withIndex('by_completedAt', q => q.gte('completedAt', from)).collect())
      .map(s => ({ exerciseId: s.exerciseId, completedAt: s.completedAt })),
})

const toLogged = (s: Doc<'sets'>) => ({
  reps: s.reps, weight: s.weight, seconds: s.seconds, distance: s.distance,
  toFailure: s.toFailure, completedAt: s.completedAt, sessionId: s.sessionId as string,
})

/** The exercise's sets from the most recent finished session that started before `before` (for suggestions). */
export const lastFor = ownerQuery({
  args: { exerciseId: v.id('exercises'), before: v.number() },
  handler: async (ctx, { exerciseId, before }) => {
    const recent = ctx.db.query('sets')
      .withIndex('by_exercise_completedAt', q => q.eq('exerciseId', exerciseId).lt('completedAt', before))
      .order('desc')
    for await (const s of recent) {
      const session = await ctx.db.get(s.sessionId)
      if (!session?.endedAt) continue
      return (await setsOf(ctx, s.sessionId))
        .filter(x => x.exerciseId === exerciseId)
        .sort((a, b) => a.completedAt - b.completedAt)
        .map(toLogged)
    }
    return []
  },
})

/** End-of-workout summary, including personal bests against everything logged before this session. */
export const summary = ownerQuery({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    const session = await ctx.db.get(id)
    if (!session) return null
    const sets = await setsOf(ctx, id)
    const byExercise = new Map<Id<'exercises'>, Doc<'sets'>[]>()
    for (const s of sets) byExercise.set(s.exerciseId, [...(byExercise.get(s.exerciseId) ?? []), s])
    const bests = []
    for (const [exerciseId, mine] of byExercise) {
      const prior = await ctx.db.query('sets')
        .withIndex('by_exercise_completedAt', q => q.eq('exerciseId', exerciseId).lt('completedAt', session.startedAt))
        .collect()
      const keys = newBests(mine.map(toLogged), prior.map(toLogged))
      if (keys.length) bests.push({ name: (await ctx.db.get(exerciseId))?.name ?? 'Exercise', keys })
    }
    return {
      setCount: sets.length,
      volume: sets.reduce((sum, s) => sum + (s.reps ?? 0) * (s.weight ?? 0), 0),
      durationMs: (session.endedAt ?? Date.now()) - session.startedAt,
      bests,
    }
  },
})
