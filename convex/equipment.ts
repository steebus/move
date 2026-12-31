import { ownerMutation, ownerQuery } from './lib/owner'
import { equipmentFields } from './schema'

/** What you train with; null = never chosen. */
export const get = ownerQuery({ args: {}, handler: ctx => ctx.db.query('equipment').first() })

export const save = ownerMutation({
  args: equipmentFields,
  handler: async (ctx, choice) => {
    const row = await ctx.db.query('equipment').first()
    if (row) await ctx.db.patch(row._id, choice)
    else await ctx.db.insert('equipment', choice)
  },
})
