import { ConvexError, v } from 'convex/values'
import { suggestions } from '../src/lib/adapt'
import { exerciseKind } from '../src/lib/activity'
import { muscleSets } from '../src/lib/heat'
import { soreFrom } from '../src/lib/injuries'
import { bringDeload, deloadWeeks, movePosition, nextFreshWeek, planSession, slotAt } from '../src/lib/program'
import type { LoggedSet } from '../src/lib/rules'
import { ADAPT } from '../src/lib/rules.constants'
import type { Doc, Id } from './_generated/dataModel'
import type { MutationCtx, QueryCtx } from './_generated/server'
import { kinds } from './lib/activity'
import { ownerMutation, ownerQuery } from './lib/owner'
import type { WithoutSystemFields } from 'convex/server'
import { workoutFields } from './workouts'
import { programFields, programOption } from './schema'

const DAY = 86_400_000
// A day is a saved workout, or a new one made with the program, so neither is ever left without the other.
const newDay = v.union(v.id('workouts'), v.object(workoutFields))
const args = { ...programFields, days: v.array(newDay) }
const saveDays = (ctx: MutationCtx, days: (Id<'workouts'> | WithoutSystemFields<Doc<'workouts'>>)[]) =>
  Promise.all(days.map(d => (typeof d === 'string' ? d : ctx.db.insert('workouts', d))))
type Fields = Pick<Doc<'programs'>, 'weeks' | 'deloadEvery'> & { days: unknown[] }

const check = ({ weeks, days, deloadEvery }: Fields) => {
  if (!days.length || days.length > 14) throw new ConvexError('a program needs 1 to 14 sessions')
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 52) throw new ConvexError('a program is 1 to 52 weeks')
  if (deloadEvery !== null && (!Number.isInteger(deloadEvery) || deloadEvery < 2)) throw new ConvexError('a deload is every 2 weeks or more')
}
const mustExist = async (ctx: QueryCtx, id: Id<'programs'>) => {
  const p = await ctx.db.get(id)
  if (!p) throw new ConvexError('program not found')
  return p
}
const deactivate = async (ctx: MutationCtx) => {
  for (const p of await ctx.db.query('programs').collect()) if (p.active) await ctx.db.patch(p._id, { active: false })
}

/** Every program, the active one first, then newest. */
export const list = ownerQuery({
  args: {},
  handler: async ctx => (await ctx.db.query('programs').order('desc').collect()).sort((a, b) => Number(b.active) - Number(a.active)),
})

/** Starts a program, which stops the one you were on. */
export const create = ownerMutation({
  args,
  handler: async (ctx, { days, ...p }) => {
    check({ ...p, days })
    await deactivate(ctx)
    return ctx.db.insert('programs', { ...p, days: await saveDays(ctx, days), active: true, position: 0, deloads: deloadWeeks(p.weeks, p.deloadEvery), changes: [], quiet: [] })
  },
})

/** Edits it where it stands: same week and day. Weeks you've been through keep the deloads they had. */
export const update = ownerMutation({
  args: { id: v.id('programs'), ...args },
  handler: async (ctx, { id, ...f }) => {
    check(f)
    const p = await mustExist(ctx, id)
    const position = movePosition(p.position, p.days.length, f.days.length)
    let deloads = p.deloads.filter(w => w <= f.weeks)
    if (f.deloadEvery !== p.deloadEvery || f.weeks > p.weeks) {
      const { week } = slotAt(position, f.days.length)
      const past = deloads.filter(w => w <= week)
      const from = Math.max(0, ...past)
      const later = f.deloadEvery ? deloadWeeks(f.weeks - from, f.deloadEvery).map(w => w + from).filter(w => w > week) : []
      deloads = f.deloadEvery === p.deloadEvery ? [...new Set([...deloads, ...later.filter(w => w > p.weeks)])].sort((a, b) => a - b) : [...past, ...later]
    }
    await ctx.db.patch(id, { ...f, days: await saveDays(ctx, f.days), position, deloads })
  },
})

/** Only one runs at a time. */
export const setActive = ownerMutation({
  args: { id: v.id('programs'), active: v.boolean() },
  handler: async (ctx, { id, active }) => {
    await mustExist(ctx, id)
    if (active) await deactivate(ctx)
    await ctx.db.patch(id, { active })
  },
})

/** Skip ahead, go back, or do any session next. */
export const goTo = ownerMutation({
  args: { id: v.id('programs'), position: v.number() },
  handler: async (ctx, { id, position }) => {
    const p = await mustExist(ctx, id)
    if (!Number.isInteger(position) || position < 0 || position > p.weeks * p.days.length) throw new ConvexError('no such session')
    await ctx.db.patch(id, { position })
  },
})

/** Makes a week a deload, or an ordinary week again. */
export const setDeload = ownerMutation({
  args: { id: v.id('programs'), week: v.number(), deload: v.boolean() },
  handler: async (ctx, { id, week, deload }) => {
    const p = await mustExist(ctx, id)
    if (!Number.isInteger(week) || week < 1 || week > p.weeks) throw new ConvexError('no such week')
    const rest = p.deloads.filter(w => w !== week)
    await ctx.db.patch(id, { deloads: deload ? [...rest, week].sort((a, b) => a - b) : rest })
  },
})

/** Accepts one of a suggestion's options. Later sessions follow it; the saved workouts stay as they are. */
export const accept = ownerMutation({
  args: { id: v.id('programs'), option: programOption, label: v.string(), now: v.number() },
  handler: async (ctx, { id, option, label, now }) => {
    const p = await mustExist(ctx, id)
    if (option.kind === 'deload') {
      const week = nextFreshWeek(p.position, p.days.length)
      if (week > p.weeks) throw new ConvexError('no weeks left to deload')
      await ctx.db.patch(id, { deloads: bringDeload(p.deloads, week, p.weeks, p.deloadEvery) })
    } else await ctx.db.patch(id, { changes: [...p.changes, { ...option, at: now, label }] })
  },
})

/** Takes back a change you accepted. */
export const undoChange = ownerMutation({
  args: { id: v.id('programs'), at: v.number() },
  handler: async (ctx, { id, at }) => {
    const p = await mustExist(ctx, id)
    await ctx.db.patch(id, { changes: p.changes.filter(c => c.at !== at) })
  },
})

/** Not now: the suggestion stays away for a while (ADAPT.quietDays). */
export const dismiss = ownerMutation({
  args: { id: v.id('programs'), key: v.string(), now: v.number() },
  handler: async (ctx, { id, key, now }) => {
    const p = await mustExist(ctx, id)
    await ctx.db.patch(id, { quiet: [...p.quiet.filter(q => q.key !== key && q.until > now), { key, until: now + ADAPT.quietDays * DAY }] })
  },
})

/** Deletes the program. Its workouts and everything logged stay. */
export const remove = ownerMutation({ args: { id: v.id('programs') }, handler: (ctx, { id }) => ctx.db.delete(id) })

/**
 * A program with its days named, the next session worked out in full, and what the app would change. Without an id,
 * the active one. ponytail: reads the whole history of the program's exercises; fine for one person's log.
 */
export const view = ownerQuery({
  args: { id: v.optional(v.id('programs')), now: v.number() },
  handler: async (ctx, { id, now }) => {
    const p = id ? await ctx.db.get(id) : (await ctx.db.query('programs').collect()).find(x => x.active)
    if (!p) return null
    const { ofWorkout } = await kinds(ctx)
    const workouts = await Promise.all(p.days.map(d => ctx.db.get(d)))
    const { week, day } = slotAt(p.position, p.days.length)
    const total = p.weeks * p.days.length
    const library = await ctx.db.query('exercises').collect()
    const byId = new Map(library.map(e => [e._id as string, e]))

    // The program's exercises as they stand, after any swaps.
    const swapped = (x: string) => p.changes.reduce((cur, c) => (c.kind === 'swap' && c.exerciseId === cur ? c.to as string : cur), x)
    const ids = [...new Set(workouts.flatMap(w => w?.blocks.flatMap(b => b.exercises.map(e => swapped(e.exerciseId))) ?? []))]
    const sessions = new Map<string, Doc<'sessions'> | null>()
    const sessionOf = async (sid: Id<'sessions'>) => {
      if (!sessions.has(sid)) sessions.set(sid, await ctx.db.get(sid))
      return sessions.get(sid)
    }
    const history = new Map<string, (LoggedSet & { startedAt: number })[]>()
    for (const x of ids) {
      const rows = await ctx.db.query('sets').withIndex('by_exercise_completedAt', q => q.eq('exerciseId', x as Id<'exercises'>)).collect()
      const kept = []
      for (const { reps, weight, seconds, distance, toFailure, completedAt, sessionId } of rows) {
        const s = await sessionOf(sessionId)
        if (s?.endedAt && !s.program?.deload) kept.push({ reps, weight, seconds, distance, toFailure, completedAt, sessionId: sessionId as string, startedAt: s.startedAt })
      }
      history.set(x, kept)
    }
    const lastOf = (x: string) => {
      const all = history.get(x) ?? []
      return all.filter(s => s.sessionId === all.at(-1)?.sessionId)
    }

    const w = p.position < total ? workouts[day] : null
    const next = w && {
      workoutId: w._id, name: w.name, kind: ofWorkout(w), restBetweenBlocksSec: w.restBetweenBlocksSec,
      ...planSession(w.blocks, { goal: p.goal, week, deloads: p.deloads, changes: p.changes, exOf: x => byId.get(x), lastOf, now }),
    }

    const weeksBack = ADAPT.heavyWeeks
    const recent = await ctx.db.query('sets').withIndex('by_completedAt', q => q.gte('completedAt', now - weeksBack * 7 * DAY)).collect()
    const muscles = new Map(library.map(e => [e._id as string, { primary: e.primaryMuscles, secondary: e.secondaryMuscles }]))
    const weekly = Array.from({ length: weeksBack }, (_, i) => muscleSets(recent, muscles, now - (i + 1) * 7 * DAY + 1, now - i * 7 * DAY))
    const mine = (await ctx.db.query('sessions').withIndex('by_startedAt').order('desc').collect()).filter(s => s.program?.id === p._id && s.endedAt !== undefined)
    // Rough sessions from before a deload don't call for another.
    const sinceDeload = mine.slice(0, mine.findIndex(s => s.program!.deload) === -1 ? undefined : mine.findIndex(s => s.program!.deload))
    const injuries = await ctx.db.query('injuries').collect()
    return {
      program: p,
      days: workouts.map((x, i) => ({ workoutId: p.days[i], name: x?.name ?? 'Deleted workout', missing: !x })),
      week, day, total, deload: p.deloads.includes(week), done: p.position >= total,
      next,
      suggestions: p.active ? suggestions({
        goal: p.goal, weeks: p.weeks, days: p.days.length, position: p.position, deloads: p.deloads, changes: p.changes, quiet: p.quiet,
        lifts: ids.flatMap(x => (byId.get(x) ? [{ ex: byId.get(x)!, sets: history.get(x) ?? [] }] : [])),
        weekly, feelings: sinceDeload.flatMap(s => (s.feeling ? [s.feeling] : [])).slice(0, ADAPT.sessions),
        spare: library.filter(e => !e.archived && !ids.includes(e._id) && exerciseKind(e) === 'workout' && !soreFrom(e, injuries).length),
        now,
      }) : [],
    }
  },
})
