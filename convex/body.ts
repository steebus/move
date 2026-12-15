import { ConvexError, v } from 'convex/values'
import { BODY_KINDS } from '../src/lib/body'
import type { Id } from './_generated/dataModel'
import { kinds } from './lib/activity'
import { ownerMutation, ownerQuery } from './lib/owner'
import { activityKind } from './schema'

export const list = ownerQuery({
  args: { kind: v.string() },
  handler: (ctx, { kind }) => ctx.db.query('metrics').withIndex('by_kind_date', q => q.eq('kind', kind)).collect(),
})

/** Records a measurement; a second one for the same kind and day replaces the first. */
export const record = ownerMutation({
  args: { kind: v.string(), date: v.string(), value: v.number() },
  handler: async (ctx, m) => {
    if (!BODY_KINDS.some(k => k.key === m.kind)) throw new ConvexError(`unknown measurement: ${m.kind}`)
    if (!(m.value > 0)) throw new ConvexError('a measurement must be above zero')
    const same = await ctx.db.query('metrics').withIndex('by_kind_date', q => q.eq('kind', m.kind).eq('date', m.date)).first()
    if (same) { await ctx.db.patch(same._id, { value: m.value }); return same._id }
    return ctx.db.insert('metrics', m)
  },
})

export const remove = ownerMutation({ args: { id: v.id('metrics') }, handler: (ctx, { id }) => ctx.db.delete(id) })

/**
 * Training per week. weekStarts are the client's local Mondays (ms, ascending); the last week runs to `end`.
 * Counts finished sessions of every kind, or only `kind`; volume is kg × reps over logged sets.
 */
export const weekly = ownerQuery({
  args: { weekStarts: v.array(v.number()), end: v.number(), kind: v.optional(activityKind) },
  handler: async (ctx, { weekStarts, end, kind }) => {
    const { ofSession } = await kinds(ctx)
    const kindOf = new Map<string, string | undefined>()
    const wanted = async (id: Id<'sessions'>) => {
      if (!kind) return true
      if (!kindOf.has(id)) { const s = await ctx.db.get(id); kindOf.set(id, s ? await ofSession(s) : undefined) }
      return kindOf.get(id) === kind
    }
    const from = weekStarts[0]
    const rows = weekStarts.map(weekStart => ({ weekStart, workouts: 0, volume: 0, reps: 0, runKm: 0, tops: 0 }))
    const bucket = (t: number) => {
      if (t < from || t >= end) return undefined
      for (let i = weekStarts.length - 1; i >= 0; i--) if (t >= weekStarts[i]) return rows[i]
    }
    for (const s of await ctx.db.query('sessions').withIndex('by_startedAt', q => q.gte('startedAt', from).lt('startedAt', end)).collect()) {
      const row = bucket(s.startedAt)
      if (!row || s.endedAt === undefined || !(await wanted(s._id))) continue
      row.workouts++
      if (s.run) row.runKm += s.run.distanceM / 1000
      if (s.climb) row.tops += s.climb.problems.length
    }
    for (const set of await ctx.db.query('sets').withIndex('by_completedAt', q => q.gte('completedAt', from).lt('completedAt', end)).collect()) {
      const row = bucket(set.completedAt)
      if (!row || !(await wanted(set.sessionId))) continue
      row.reps += set.reps ?? 0
      row.volume += (set.weight ?? 0) * (set.reps ?? 0)
    }
    return rows.map(r => ({ ...r, runKm: Math.round(r.runKm * 10) / 10 }))
  },
})
