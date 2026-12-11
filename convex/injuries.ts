import { ConvexError, v } from 'convex/values'
import { AREAS } from '../src/lib/muscles'
import { ownerMutation, ownerQuery } from './lib/owner'
import { injuryFields } from './schema'

const check = ({ kind, muscle }: { kind?: string; muscle: string }) => {
  if (kind === 'sickness') return
  if (!(AREAS as readonly string[]).includes(muscle)) throw new ConvexError(`unknown body area: ${muscle}`)
}

export const list = ownerQuery({
  args: {},
  handler: ctx => ctx.db.query('injuries').withIndex('by_startedOn').order('desc').collect(),
})

export const create = ownerMutation({
  args: injuryFields,
  handler: async (ctx, injury) => { check(injury); return ctx.db.insert('injuries', injury) },
})

export const update = ownerMutation({
  args: { id: v.id('injuries'), ...injuryFields },
  handler: async (ctx, { id, ...injury }) => { check(injury); await ctx.db.replace(id, injury) },
})

export const remove = ownerMutation({ args: { id: v.id('injuries') }, handler: (ctx, { id }) => ctx.db.delete(id) })
