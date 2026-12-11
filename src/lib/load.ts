import type { Goal, Target, Targets } from '../../convex/schema'
import { isLowerBody } from './muscles'
import { epley, goalDefaults } from './rules'
import { INCREMENT_KG, LOAD_PCT, VOLUME_SCALE } from './rules.constants'

const DAY = 86_400_000
/** What you did last time on an exercise: the best set of its most recent session. */
export type Last = { at: number; weight?: number; reps?: number; time?: number; distance?: number }

/** Strength held for two weeks off, then 2.5% lost a week, bottoming out at 70%. */
export const decay = (gapMs: number) => {
  const weeks = Math.max(0, Math.floor((gapMs / DAY - 14) / 7))
  return Math.max(0.7, Math.round((1 - 0.025 * weeks) * 1000) / 1000)
}

const value = (v: number): Target => ({ kind: 'value', value: v })

/**
 * Starting targets for an exercise in a workout with this goal. Weight comes from last time's estimated 1RM at the
 * goal's %, or for weight-only work last time's weight; time and distance scale with the goal. A gap since last time
 * brings it all down. With no goal, last time is repeated.
 */
export function suggestTargets(ex: { tracks: string[]; pattern: string }, goal: Goal, last: Last | undefined, now = Date.now()): Targets {
  const t: Targets = {}
  const reps = goalDefaults(goal).reps
  if (reps && ex.tracks.includes('reps')) t.reps = reps
  if (!last) return t
  const d = decay(now - last.at)
  if (ex.tracks.includes('weight') && last.weight) {
    const step = isLowerBody(ex.pattern as never) ? INCREMENT_KG.lower : INCREMENT_KG.upper
    const max = ex.tracks.includes('reps') && last.reps ? epley(last.weight, last.reps) : null
    const kg = goal && max ? max * LOAD_PCT[goal] * d : last.weight * d
    const out = kg === last.weight ? kg : Math.floor(kg / step) * step
    if (out > 0) t.weight = value(out)
  }
  const scale = (goal ? VOLUME_SCALE[goal] : 1) * d
  if (ex.tracks.includes('time') && last.time) t.time = value(Math.max(5, Math.round((last.time * scale) / 5) * 5))
  if (ex.tracks.includes('distance') && last.distance) t.distance = value(Math.max(10, Math.round((last.distance * scale) / 10) * 10))
  return t
}
