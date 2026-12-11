import { v } from 'convex/values'
import { ownerMutation, ownerQuery } from './lib/owner'
import { goalSpec } from './schema'

/** Every goal with where you are against it. weekStart is the client's local Monday 00:00 (ms). */
export const progress = ownerQuery({
  args: { weekStart: v.number() },
  handler: async (ctx, { weekStart }) => {
    const goals = await ctx.db.query('goals').collect()
    return Promise.all(goals.map(async ({ _id, goal }) => {
      if (goal.kind === 'habit') {
        const week = await ctx.db.query('sessions').withIndex('by_startedAt', q => q.gte('startedAt', weekStart)).collect()
        const current = week.filter(s => s.endedAt !== undefined).length
        return { _id, kind: goal.kind, label: `${goal.perWeek} workouts a week`, current, target: goal.perWeek, done: current >= goal.perWeek }
      }
      const name = (await ctx.db.get(goal.exerciseId))?.name ?? 'Deleted exercise'
      const sets = await ctx.db.query('sets').withIndex('by_exercise_completedAt', q => q.eq('exerciseId', goal.exerciseId)).collect()
      const current = Math.max(0, ...sets.map(s => s.weight ?? 0))
      return { _id, kind: goal.kind, label: `${name} ${goal.weight} kg`, current, target: goal.weight, done: current >= goal.weight }
    }))
  },
})

export const create = ownerMutation({ args: { goal: goalSpec }, handler: (ctx, { goal }) => ctx.db.insert('goals', { goal }) })
export const remove = ownerMutation({ args: { id: v.id('goals') }, handler: (ctx, { id }) => ctx.db.delete(id) })
