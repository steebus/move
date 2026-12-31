import { ConvexError, type Infer, v } from 'convex/values'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { COLOURS, isHard, type Top, withCount } from '../src/lib/climb'
import { ownerMutation, ownerQuery } from './lib/owner'
import type { Block } from './schema'

// A climbing session is a session of type 'climb' holding its tops and circuit laps, logged live at the wall.
async function climbOf(ctx: MutationCtx, id: Id<'sessions'>) {
  const s = await ctx.db.get(id)
  if (s?.type !== 'climb' || !s.climb) throw new ConvexError('not a climbing session')
  return s.climb
}
export const topCount = v.object({ colour: v.string(), first: v.optional(v.boolean()), count: v.number() })
function withCounts(problems: Top[], counts: Infer<typeof topCount>[]) {
  for (const { colour, first, count } of counts) {
    if (!COLOURS.some(c => c.key === colour)) throw new ConvexError(`unknown colour: ${colour}`)
    problems = withCount(problems, colour, !!first, Math.max(0, Math.round(count)))
  }
  return problems
}
const shape = (s: Doc<'sessions'>) =>
  ({ _id: s._id, startedAt: s.startedAt, endedAt: s.endedAt, place: s.climb?.place, laps: s.climb?.laps ?? 0, problems: s.climb?.problems ?? [] })

export const start = ownerMutation({
  args: { startedAt: v.number(), place: v.optional(v.string()) },
  handler: (ctx, { startedAt, place }) => ctx.db.insert('sessions', { type: 'climb', blocks: [], startedAt, climb: { place, problems: [], laps: 0 } }),
})

/** A climbing session on a past day, logged after the fact: how long, and the tops if you counted. */
export const logPast = ownerMutation({
  args: { startedAt: v.number(), durationMin: v.number(), place: v.optional(v.string()), tops: v.optional(v.array(topCount)), laps: v.optional(v.number()) },
  handler: (ctx, { startedAt, durationMin, place, tops, laps }) =>
    ctx.db.insert('sessions', {
      type: 'climb', blocks: [], startedAt, endedAt: startedAt + Math.max(1, durationMin) * 60_000,
      climb: { place, problems: withCounts([], tops ?? []), laps: Math.max(0, laps ?? 0) },
    }),
})

/** Sets a logged session's place, circuit laps and how many tops of the colours given; the rest stays. */
export const edit = ownerMutation({
  args: { id: v.id('sessions'), place: v.optional(v.string()), tops: v.optional(v.array(topCount)), laps: v.optional(v.number()) },
  handler: async (ctx, { id, place, tops, laps }) => {
    const c = await climbOf(ctx, id)
    await ctx.db.patch(id, { climb: { place: place ?? c.place, problems: withCounts(c.problems, tops ?? []), laps: Math.max(0, laps ?? c.laps ?? 0) } })
  },
})

/** The climbing session still open, if any. */
export const active = ownerQuery({
  args: {},
  handler: async ctx => {
    const s = await ctx.db.query('sessions').withIndex('by_startedAt').order('desc')
      .filter(q => q.and(q.eq(q.field('type'), 'climb'), q.eq(q.field('endedAt'), undefined))).first()
    return s ? shape(s) : null
  },
})

export const list = ownerQuery({
  args: {},
  handler: async ctx =>
    (await ctx.db.query('sessions').withIndex('by_startedAt').order('desc')
      .filter(q => q.and(q.eq(q.field('type'), 'climb'), q.neq(q.field('endedAt'), undefined))).collect()).map(shape),
})

export const addTop = ownerMutation({
  args: { id: v.id('sessions'), colour: v.string(), first: v.optional(v.boolean()) },
  handler: async (ctx, { id, colour, first }) => {
    if (!COLOURS.some(c => c.key === colour)) throw new ConvexError(`unknown colour: ${colour}`)
    const c = await climbOf(ctx, id)
    await ctx.db.patch(id, { climb: { ...c, problems: [...c.problems, { grade: colour, first: !!first && isHard(colour) }] } })
  },
})

export const undoTop = ownerMutation({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    const c = await climbOf(ctx, id)
    await ctx.db.patch(id, { climb: { ...c, problems: c.problems.slice(0, -1) } })
  },
})

export const addLap = ownerMutation({
  args: { id: v.id('sessions'), delta: v.number() },
  handler: async (ctx, { id, delta }) => {
    const c = await climbOf(ctx, id)
    await ctx.db.patch(id, { climb: { ...c, laps: Math.max(0, (c.laps ?? 0) + delta) } })
  },
})

/** Edits a logged session's tops against what's stored, so taps made before the last one comes back still count. */
export const setTopCount = ownerMutation({
  args: { id: v.id('sessions'), colour: v.string(), first: v.boolean(), delta: v.number() },
  handler: async (ctx, { id, colour, first, delta }) => {
    if (!COLOURS.some(c => c.key === colour)) throw new ConvexError(`unknown colour: ${colour}`)
    const c = await climbOf(ctx, id)
    const have = c.problems.filter(p => p.grade === colour && (!isHard(colour) || !!p.first === first)).length
    await ctx.db.patch(id, { climb: { ...c, problems: withCount(c.problems, colour, first, Math.max(0, have + delta)) } })
  },
})

export const setPlace = ownerMutation({
  args: { id: v.id('sessions'), place: v.optional(v.string()) },
  handler: async (ctx, { id, place }) => { const c = await climbOf(ctx, id); await ctx.db.patch(id, { climb: { ...c, place } }) },
})

export const finish = ownerMutation({
  args: { id: v.id('sessions'), endedAt: v.number() },
  handler: async (ctx, { id, endedAt }) => { await climbOf(ctx, id); await ctx.db.patch(id, { endedAt }) },
})

export const remove = ownerMutation({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => { await climbOf(ctx, id); await ctx.db.delete(id) },
})

// Standard climbing training, run by the ordinary coach (timed blocks give Tabata timing and beeps).
const forearms = { primaryMuscles: ['forearm'], secondaryMuscles: ['biceps', 'upper-back'], type: 'compound' as const, pattern: 'pull' as const, notes: '' }
const TRAINING = {
  circuitTabata: { name: 'Circuit wall Tabata', ex: { ...forearms, name: 'Circuit wall', equipment: 'Climbing wall', tracks: ['time' as const] }, block: { kind: 'timed', rounds: 8, workSec: 20, restSec: 10 } },
  easyTabata: { name: 'Easy climbs Tabata', ex: { ...forearms, name: 'Easy climbs', equipment: 'Climbing wall', tracks: ['time' as const] }, block: { kind: 'timed', rounds: 8, workSec: 20, restSec: 10 } },
  repeaters: { name: 'Hangboard repeaters', ex: { ...forearms, name: 'Hangboard repeaters', equipment: 'Hangboard', tracks: ['time' as const, 'weight' as const] }, block: { kind: 'timed', rounds: 6, workSec: 7, restSec: 3 } },
  maxHangs: { name: 'Max hangs', ex: { ...forearms, name: 'Max hangs', equipment: 'Hangboard', tracks: ['time' as const, 'weight' as const] }, block: { kind: 'standard', rounds: 5, restBetweenSec: 0, restAfterRoundSec: 180 }, targets: { time: { kind: 'value' as const, value: 10 } } },
  campus: { name: 'Campus ladders', ex: { ...forearms, primaryMuscles: ['forearm', 'upper-back'], name: 'Campus ladders', equipment: 'Campus board', tracks: ['reps' as const] }, block: { kind: 'standard', rounds: 5, restBetweenSec: 0, restAfterRoundSec: 180 }, targets: { reps: { kind: 'range' as const, min: 3, max: 6 } } },
}
export type TrainingKind = keyof typeof TRAINING

/** Finds or makes the workout (and its exercise) for one kind of climbing training. */
export const trainingWorkout = ownerMutation({
  args: { kind: v.union(...Object.keys(TRAINING).map(k => v.literal(k as TrainingKind))) },
  handler: async (ctx, { kind }) => {
    const t = TRAINING[kind]
    const existing = (await ctx.db.query('workouts').collect()).find(w => !w.oneOff && w.name === t.name)
    if (existing) return existing._id
    const ex = (await ctx.db.query('exercises').withIndex('by_name', q => q.eq('name', t.ex.name)).first())?._id
      ?? await ctx.db.insert('exercises', { ...t.ex, archived: false })
    const targets = 'targets' in t ? t.targets : {}
    const block = { ...t.block, exercises: [{ exerciseId: ex, targets }] } as Block
    return ctx.db.insert('workouts', { name: t.name, notes: 'Climbing training.', goal: null, blocks: [block], kind: 'climb' })
  },
})
