import { paginationOptsValidator } from 'convex/server'
import { v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { QueryCtx } from './_generated/server'
import { ConvexError } from 'convex/values'
import { kinds } from './lib/activity'
import { ownerMutation, ownerQuery } from './lib/owner'
import { newBests } from '../src/lib/rules'
import { COLOURS, summary as climbSummary } from '../src/lib/climb'
import { setsFromBlocks } from '../src/lib/pastLog'
import { bestOf, climbRank, effort } from '../src/lib/effort'
import { formatSet } from '../src/lib/format'
import { highlights as highlightsOf, type Recap } from '../src/lib/moments'
import { activityKind, block, setValues } from './schema'

export const pastSet = v.object({ exerciseId: v.id('exercises'), ...setValues, toFailure: v.optional(v.boolean()) })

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
  args: {
    workoutId: v.optional(v.id('workouts')), blocks: v.array(block), startedAt: v.number(),
    program: v.optional(v.object({ id: v.id('programs'), position: v.number(), deload: v.boolean() })),
  },
  handler: (ctx, args) => ctx.db.insert('sessions', { type: 'strength', ...args }),
})

/**
 * A workout done on a past day, logged after the fact: a finished session with the sets given, else the ones its
 * workout's targets describe. With sets it needs no saved workout.
 */
export const logPast = ownerMutation({
  args: {
    workoutId: v.optional(v.id('workouts')), startedAt: v.number(), durationMin: v.number(),
    sets: v.optional(v.array(pastSet)), feeling: v.optional(v.number()), note: v.optional(v.string()),
  },
  handler: async (ctx, { workoutId, startedAt, durationMin, sets: given, feeling, note }) => {
    const w = workoutId && (await ctx.db.get(workoutId))
    if (workoutId && !w) throw new ConvexError('workout not found')
    if (!w && !given?.length) throw new ConvexError('log a saved workout, or the sets you did')
    const endedAt = startedAt + durationMin * 60_000
    const blocks = w ? w.blocks : []
    const id = await ctx.db.insert('sessions', { type: 'strength', workoutId, blocks, startedAt, endedAt, feeling, note })
    const rounds = new Map<string, number>()
    const sets = given?.map(s => {
      const round = (rounds.get(s.exerciseId) ?? 0) + 1
      rounds.set(s.exerciseId, round)
      return { ...s, toFailure: !!s.toFailure, round, blockIndex: Math.max(0, blocks.findIndex(b => b.exercises.some(e => e.exerciseId === s.exerciseId))) }
    }) ?? setsFromBlocks(blocks)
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
    if (!existing) return ctx.db.insert('sets', args)
    await ctx.db.patch(existing._id, args) // sent again: after a dropped reply, or edited before it was confirmed
    return existing._id
  },
})

export const updateSet = ownerMutation({
  args: { id: v.id('sets'), ...setValues, toFailure: v.optional(v.boolean()) },
  handler: (ctx, { id, ...patch }) => ctx.db.patch(id, patch),
})

/** Adds a set to a logged session: the exercise's next round, copying its last set, or starting values from its tracks. */
export const addSet = ownerMutation({
  args: { sessionId: v.id('sessions'), exerciseId: v.id('exercises') },
  handler: async (ctx, { sessionId, exerciseId }) => {
    const session = await mustExist(ctx, sessionId)
    const ex = await ctx.db.get(exerciseId)
    if (!ex) throw new ConvexError('exercise not found')
    const sets = (await setsOf(ctx, sessionId)).sort((a, b) => a.completedAt - b.completedAt)
    const mine = sets.filter(s => s.exerciseId === exerciseId)
    const last = mine.at(-1)
    const start = { reps: 10, weight: 0, seconds: 30, distance: 100 }
    const pick = <K extends keyof typeof start>(k: K, track: string) => (ex.tracks.includes(track as never) ? (last?.[k] ?? start[k]) : undefined)
    return ctx.db.insert('sets', {
      sessionId, exerciseId, clientId: `add-${sessionId}-${sets.length}-${Date.now()}`,
      blockIndex: last?.blockIndex ?? 0, round: Math.max(0, ...mine.map(s => s.round)) + 1, toFailure: false,
      reps: pick('reps', 'reps'), weight: pick('weight', 'weight'), seconds: pick('seconds', 'time'), distance: pick('distance', 'distance'),
      completedAt: (sets.at(-1)?.completedAt ?? session.startedAt) + 1,
    })
  },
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
    const s = await mustExist(ctx, id)
    await ctx.db.patch(id, patch)
    // A program moves on once its session has something logged, unless you've moved it yourself meanwhile.
    const p = s.program && s.endedAt === undefined ? await ctx.db.get(s.program.id) : null
    if (p && p.position === s.program!.position && (await setsOf(ctx, id)).length) await ctx.db.patch(p._id, { position: p.position + 1 })
  },
})

/**
 * Edits a logged session. Moving `startedAt` moves its sets' times with it, so trends and bests follow the new day.
 * A run's end comes from its time; `run` only applies to runs (climbs edit through convex/climbs.ts).
 */
export const update = ownerMutation({
  args: {
    id: v.id('sessions'),
    feeling: v.optional(v.number()),
    note: v.optional(v.string()),
    startedAt: v.optional(v.number()),
    endedAt: v.optional(v.number()),
    run: v.optional(v.object({ distanceM: v.number(), durationSec: v.number() })),
  },
  handler: async (ctx, { id, ...patch }) => {
    const s = await mustExist(ctx, id)
    if (patch.run && s.type !== 'run') throw new ConvexError('not a run')
    if (patch.run && !(patch.run.distanceM > 0 && patch.run.durationSec > 0)) throw new ConvexError('a run needs a distance and a time')
    const startedAt = patch.startedAt ?? s.startedAt
    const shift = startedAt - s.startedAt
    if (s.type === 'run' && s.endedAt) patch.endedAt = startedAt + (patch.run ?? s.run!).durationSec * 1000
    else if (shift && s.endedAt && patch.endedAt === undefined) patch.endedAt = s.endedAt + shift
    if (patch.endedAt !== undefined && patch.endedAt <= startedAt) throw new ConvexError('it has to end after it starts')
    if (shift) for (const x of await setsOf(ctx, id)) await ctx.db.patch(x._id, { completedAt: x.completedAt + shift })
    await ctx.db.patch(id, patch)
  },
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

/** The exercise's sets from the most recent finished session that started before `before`, deloads aside (for suggestions). */
export const lastFor = ownerQuery({
  args: { exerciseId: v.id('exercises'), before: v.number() },
  handler: (ctx, { exerciseId, before }) => lastSets(ctx, exerciseId, before),
})

/** The same for several exercises at once, by exercise id: what the coach would start each from. */
export const lastForMany = ownerQuery({
  args: { exerciseIds: v.array(v.id('exercises')), before: v.number() },
  handler: async (ctx, { exerciseIds, before }) =>
    Object.fromEntries(await Promise.all(exerciseIds.map(async id => [id, await lastSets(ctx, id, before)] as const))),
})

async function lastSets(ctx: QueryCtx, exerciseId: Id<'exercises'>, before: number) {
  const recent = ctx.db.query('sets')
    .withIndex('by_exercise_completedAt', q => q.eq('exerciseId', exerciseId).lt('completedAt', before))
    .order('desc')
  for await (const s of recent) {
    const session = await ctx.db.get(s.sessionId)
    if (!session?.endedAt || session.program?.deload) continue
    return (await setsOf(ctx, s.sessionId))
      .filter(x => x.exerciseId === exerciseId)
      .sort((a, b) => a.completedAt - b.completedAt)
      .map(toLogged)
  }
  return []
}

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
      workoutId: session.workoutId,
      setCount: sets.length,
      volume: sets.reduce((sum, s) => sum + (s.reps ?? 0) * (s.weight ?? 0), 0),
      durationMs: (session.endedAt ?? Date.now()) - session.startedAt,
      bests,
    }
  },
})

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined)
const volumeOf = (sets: Doc<'sets'>[]) => sets.reduce((sum, s) => sum + (s.reps ?? 0) * (s.weight ?? 0), 0)
const pct = (e: number) => Math.round(e * 100)

/**
 * One activity against your record: its length (and volume, or pace) against the average of its kind, and each set
 * (or climbing top) as a share of your best before it. ponytail: averages read every session of the kind; fine for
 * one person's log.
 */
export const stats = ownerQuery({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    const s = await ctx.db.get(id)
    if (!s) return null
    const minutesOf = (x: Doc<'sessions'>) => ((x.endedAt ?? x.startedAt) - x.startedAt) / 60_000
    const { ofSession } = await kinds(ctx)
    const kind = await ofSession(s)
    const others = []
    for (const x of await ctx.db.query('sessions').collect()) {
      if (x._id !== id && x.endedAt !== undefined && (await ofSession(x)) === kind) others.push(x)
    }
    const sets = (await setsOf(ctx, id)).sort((a, b) => a.completedAt - b.completedAt)
    const bars: { label: string; pct: number; best: boolean }[] = []
    const newBests = new Set<string>()
    const bar = (label: string, e: number | null, name = label) => {
      if (e === null) return
      bars.push({ label, pct: pct(e), best: e > 1 })
      if (e > 1) newBests.add(name)
    }

    if (s.type === 'climb') {
      const before = others.filter(x => x.startedAt < s.startedAt).flatMap(x => x.climb?.problems ?? [])
      const mine = s.climb?.problems ?? []
      const best = Math.max(0, ...before.map(p => climbRank(p.grade))) || Math.max(0, ...mine.map(p => climbRank(p.grade)))
      for (const p of mine) {
        const r = climbRank(p.grade)
        if (r) bar(COLOURS[r - 1].label, r / best)
      }
    } else {
      const names: Record<string, string> = {}
      const bests: Record<string, ReturnType<typeof bestOf>> = {}
      for (const x of sets) {
        if (!(x.exerciseId in bests)) {
          names[x.exerciseId] = (await ctx.db.get(x.exerciseId))?.name ?? 'Exercise'
          const prior = await ctx.db.query('sets')
            .withIndex('by_exercise_completedAt', q => q.eq('exerciseId', x.exerciseId).lt('completedAt', s.startedAt)).collect()
          // First time on an exercise (or on one of its measures): this session's own best set is the baseline.
          bests[x.exerciseId] = { ...bestOf(sets.filter(y => y.exerciseId === x.exerciseId)), ...bestOf(prior) }
        }
        bar(`${names[x.exerciseId]} · ${formatSet(x)}`, effort(x, bests[x.exerciseId]), names[x.exerciseId])
      }
    }

    const paceOf = (x: Doc<'sessions'>) => (x.run && x.run.distanceM > 0 ? x.run.durationSec / (x.run.distanceM / 1000) : undefined)
    const strength = s.type === 'strength'
    const otherVolumes = strength ? await Promise.all(others.map(async x => volumeOf(await setsOf(ctx, x._id)))) : []
    const round = (n?: number) => (n === undefined ? undefined : Math.round(n))
    return {
      durationMin: Math.round(minutesOf(s)),
      avgDurationMin: round(mean(others.map(minutesOf))),
      volume: strength ? volumeOf(sets) : undefined,
      avgVolume: strength ? round(mean(otherVolumes)) : undefined,
      paceSec: round(paceOf(s)),
      avgPaceSec: round(mean(others.map(paceOf).filter(p => p !== undefined))),
      bars,
      peak: bars.length ? Math.max(...bars.map(b => b.pct)) : undefined,
      newBests: [...newBests],
    }
  },
})

/** The end-of-activity highlights ("Longest workout this month", "First Red top in 3 weeks"…). */
export const highlights = ownerQuery({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    const me = await ctx.db.get(id)
    if (!me) return []
    const { ofSession } = await kinds(ctx)
    // ponytail: reads every session and set; fine for one person's history, index by month if it ever drags.
    const bySession = new Map<string, Doc<'sets'>[]>()
    for (const x of await ctx.db.query('sets').collect()) bySession.set(x.sessionId, [...(bySession.get(x.sessionId) ?? []), x])
    const recap = async (s: Doc<'sessions'>): Promise<Recap> => {
      const sets = bySession.get(s._id) ?? []
      return {
        startedAt: s.startedAt,
        kind: await ofSession(s),
        minutes: ((s.endedAt ?? s.startedAt) - s.startedAt) / 60_000,
        volume: sets.reduce((t, x) => t + (x.weight ?? 0) * (x.reps ?? 0), 0),
        sets: sets.length,
        tops: (s.climb?.problems ?? []).map(p => p.grade),
      }
    }
    const earlier: Recap[] = []
    for (const s of await ctx.db.query('sessions').collect()) {
      if (s._id !== id && s.endedAt !== undefined && s.startedAt < me.startedAt) earlier.push(await recap(s))
    }
    return highlightsOf(await recap(me), earlier)
  },
})
