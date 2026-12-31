import { v } from 'convex/values'
import { goalProgress } from '../src/lib/goals'
import { kinds } from './lib/activity'
import { ownerMutation, ownerQuery } from './lib/owner'
import { goalSpec } from './schema'

/**
 * Every goal with where you are against it. weekStart/monthStart are the client's local Monday and 1st, 00:00 (ms).
 * ponytail: reads every finished session and set each time; fine for one person's log, index by date if it drags.
 */
export const progress = ownerQuery({
  args: { weekStart: v.number(), monthStart: v.optional(v.number()) },
  handler: async (ctx, { weekStart, monthStart }) => {
    const goals = await ctx.db.query('goals').collect()
    if (!goals.length) return []
    const sets = await ctx.db.query('sets').collect()
    const { ofSession } = await kinds(ctx)
    const finished = (await ctx.db.query('sessions').collect()).filter(s => s.endedAt !== undefined)
    const done = await Promise.all(finished.map(async s => ({
      startedAt: s.startedAt,
      kind: await ofSession(s),
      minutes: Math.round((s.endedAt! - s.startedAt) / 60_000),
      km: (s.run?.distanceM ?? 0) / 1000,
      volume: sets.filter(x => x.sessionId === s._id).reduce((n, x) => n + (x.weight ?? 0) * (x.reps ?? 0), 0),
      tops: s.climb?.problems ?? [],
    })))
    const names = new Map<string, string>()
    for (const { goal } of goals) if ('exerciseId' in goal) names.set(goal.exerciseId, (await ctx.db.get(goal.exerciseId))?.name ?? 'Deleted exercise')
    const from = { week: weekStart, month: monthStart ?? weekStart }
    return goals.map(({ _id, goal }) => ({ _id, kind: goal.kind, ...goalProgress(goal, done, sets, from, id => names.get(id) ?? '') }))
  },
})

export const create = ownerMutation({ args: { goal: goalSpec }, handler: (ctx, { goal }) => ctx.db.insert('goals', { goal }) })
export const update = ownerMutation({ args: { id: v.id('goals'), goal: goalSpec }, handler: (ctx, { id, goal }) => ctx.db.patch(id, { goal }) })
export const remove = ownerMutation({ args: { id: v.id('goals') }, handler: (ctx, { id }) => ctx.db.delete(id) })
