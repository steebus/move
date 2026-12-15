import type { Doc } from '../_generated/dataModel'
import type { QueryCtx } from '../_generated/server'
import { type ActivityKind, kindOfBlocks, sessionKind, workoutKind } from '../../src/lib/activity'

/**
 * Works out kinds for workouts and sessions, reading the exercise library once (archived exercises included, as
 * old workouts and sessions use them). ponytail: one person's library; fine to read whole.
 */
export async function kinds(ctx: QueryCtx) {
  const exercises = new Map((await ctx.db.query('exercises').collect()).map(e => [e._id as string, e]))
  const exOf = (id: string) => exercises.get(id)
  const byWorkout = new Map<string, ActivityKind | undefined>()
  const ofWorkout = (w: Doc<'workouts'>) => workoutKind(w, exOf)
  const ofSession = async (s: Doc<'sessions'>): Promise<ActivityKind> => {
    if (s.type !== 'strength') return sessionKind(s.type, undefined)
    if (!s.workoutId) return sessionKind('strength', kindOfBlocks(s.blocks, exOf))
    if (!byWorkout.has(s.workoutId)) {
      const w = await ctx.db.get(s.workoutId)
      byWorkout.set(s.workoutId, w ? ofWorkout(w) : undefined)
    }
    return sessionKind('strength', byWorkout.get(s.workoutId) ?? kindOfBlocks(s.blocks, exOf))
  }
  return { ofWorkout, ofSession }
}
