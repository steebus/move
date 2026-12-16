// Load ("effort" in code: `workoutStats.load` already means hard sets per muscle): a set as a share of your best on
// that exercise, so every exercise, hold and climb reads on one scale. 1 = your best; over 1 is a new best.
import type { Block, Target, Targets } from '../../convex/schema'
import { COLOURS } from './climb'
import { epley } from './rules'

export type EffortSet = { reps?: number; weight?: number; seconds?: number; distance?: number }
export type Best = { e1rm?: number; reps?: number; seconds?: number; weightSeconds?: number; distance?: number }

/** Which measure a set is scored on, and its value: the first that applies. */
function measure(s: EffortSet): [keyof Best, number] | null {
  if (s.weight && s.weight > 0 && s.reps && s.reps >= 1) return ['e1rm', epley(s.weight, s.reps)!]
  if (s.seconds && s.weight && s.weight > 0) return ['weightSeconds', s.weight * s.seconds]
  if (s.seconds) return ['seconds', s.seconds]
  if (s.reps) return ['reps', s.reps]
  if (s.distance) return ['distance', s.distance]
  return null
}

export function bestOf(sets: EffortSet[]): Best {
  const out: Best = {}
  for (const s of sets) {
    const m = measure(s)
    if (m && m[1] > (out[m[0]] ?? 0)) out[m[0]] = m[1]
  }
  return out
}

export function effort(set: EffortSet, best: Best): number | null {
  const m = measure(set)
  const b = m && best[m[0]]
  return m && b ? m[1] / b : null
}

/** Blue 1 … red 5; anything else (old V-grades) 0, so it isn't scored. */
export const climbRank = (grade: string) => COLOURS.findIndex(c => c.key === grade) + 1

const mid = (t?: Target) => (t?.kind === 'value' ? t.value : t?.kind === 'range' ? (t.min + t.max) / 2 : undefined)

/** The set a block's targets plan: middle of a range, the value of a value; to failure can't be scored. */
export function plannedSet(t: Targets): EffortSet {
  const out: EffortSet = { reps: mid(t.reps), weight: mid(t.weight), seconds: mid(t.time), distance: mid(t.distance) }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined))
}


/** The heaviest planned set in a block, against your bests; null when none of it can be scored. */
export function blockPeak(block: Block, bests: Record<string, Best>): number | null {
  const scores = block.exercises.map(e => effort(plannedSet(e.targets), bests[e.exerciseId] ?? {})).filter(x => x !== null)
  return scores.length ? Math.max(...scores) : null
}

/** Only the targets an exercise still tracks (a target can be left behind when its tracks change). */
export const tracked = (t: Targets, tracks: readonly string[]): Targets =>
  Object.fromEntries(Object.entries(t).filter(([k]) => tracks.includes(k))) as Targets
