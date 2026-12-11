import { ConvexError, v } from 'convex/values'
import type { Id } from './_generated/dataModel'
import type { MutationCtx } from './_generated/server'
import { GRADES } from '../src/lib/climb'
import { ownerMutation, ownerQuery } from './lib/owner'

// A climbing session is a session of type 'climb' holding its problems, logged live at the wall.
async function climbOf(ctx: MutationCtx, id: Id<'sessions'>) {
  const s = await ctx.db.get(id)
  if (s?.type !== 'climb' || !s.climb) throw new ConvexError('not a climbing session')
  return s.climb
}
const checkGrade = (g: string) => {
  if (!(GRADES as readonly string[]).includes(g)) throw new ConvexError(`unknown grade: ${g}`)
}
const shape = (s: { _id: Id<'sessions'>; startedAt: number; endedAt?: number; climb?: { place?: string; problems: { grade: string; attempts: number; sent: boolean }[] } }) =>
  ({ _id: s._id, startedAt: s.startedAt, endedAt: s.endedAt, place: s.climb?.place, problems: s.climb?.problems ?? [] })

export const start = ownerMutation({
  args: { startedAt: v.number(), place: v.optional(v.string()) },
  handler: (ctx, { startedAt, place }) => ctx.db.insert('sessions', { type: 'climb', blocks: [], startedAt, climb: { place, problems: [] } }),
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

export const addProblem = ownerMutation({
  args: { id: v.id('sessions'), grade: v.string() },
  handler: async (ctx, { id, grade }) => {
    checkGrade(grade)
    const c = await climbOf(ctx, id)
    await ctx.db.patch(id, { climb: { ...c, problems: [...c.problems, { grade, attempts: 1, sent: false }] } })
  },
})

export const setProblem = ownerMutation({
  args: { id: v.id('sessions'), index: v.number(), attempts: v.number(), sent: v.boolean() },
  handler: async (ctx, { id, index, attempts, sent }) => {
    const c = await climbOf(ctx, id)
    if (!c.problems[index]) throw new ConvexError('no such problem')
    await ctx.db.patch(id, { climb: { ...c, problems: c.problems.map((p, i) => (i === index ? { ...p, attempts: Math.max(1, attempts), sent } : p)) } })
  },
})

export const removeProblem = ownerMutation({
  args: { id: v.id('sessions'), index: v.number() },
  handler: async (ctx, { id, index }) => {
    const c = await climbOf(ctx, id)
    await ctx.db.patch(id, { climb: { ...c, problems: c.problems.filter((_, i) => i !== index) } })
  },
})

export const finish = ownerMutation({
  args: { id: v.id('sessions'), endedAt: v.number() },
  handler: async (ctx, { id, endedAt }) => { await climbOf(ctx, id); await ctx.db.patch(id, { endedAt }) },
})

export const remove = ownerMutation({
  args: { id: v.id('sessions') },
  handler: async (ctx, { id }) => { await climbOf(ctx, id); await ctx.db.delete(id) },
})
