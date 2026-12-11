import { ConvexError, v } from 'convex/values'
import { ownerMutation, ownerQuery } from './lib/owner'

// A run is a session of type 'run', so it shares the timeline (history, calendar, goals) with workouts.
export const log = ownerMutation({
  args: { startedAt: v.number(), distanceM: v.number(), durationSec: v.number(), feeling: v.optional(v.number()), note: v.optional(v.string()) },
  handler: async (ctx, { startedAt, distanceM, durationSec, feeling, note }) => {
    if (!(distanceM > 0) || !(durationSec > 0)) throw new ConvexError('a run needs a distance and a time')
    return ctx.db.insert('sessions', { type: 'run', blocks: [], startedAt, endedAt: startedAt + durationSec * 1000, feeling, note, run: { distanceM, durationSec } })
  },
})

export const list = ownerQuery({
  args: {},
  handler: async ctx =>
    (await ctx.db.query('sessions').withIndex('by_startedAt').order('desc').filter(q => q.eq(q.field('type'), 'run')).collect())
      .map(s => ({ _id: s._id, startedAt: s.startedAt, feeling: s.feeling, note: s.note, distanceM: s.run?.distanceM ?? 0, durationSec: s.run?.durationSec ?? 0 })),
})

export const remove = ownerMutation({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => {
    if ((await ctx.db.get(id))?.type !== 'run') throw new ConvexError('not a run')
    await ctx.db.delete(id)
  },
})
