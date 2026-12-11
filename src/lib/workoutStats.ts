import type { Block, Target, Targets } from '../../convex/schema'
import type { Level } from './heat'
import { ESTIMATE, SECONDARY_CREDIT, WORKOUT_LEVELS } from './rules.constants'

type Ex = { primaryMuscles: string[]; secondaryMuscles: string[] }
export type WorkoutStats = {
  seconds: number // estimated total, rests included
  exercises: number // distinct exercises
  sets: number // sets, or work intervals in timed blocks
  open: boolean // an open-ended block was guessed at ESTIMATE.openRounds rounds
  load: Record<string, number> // hard sets per muscle
  levels: Record<string, Level> // load as light / medium / heavy
}

const mid = (t?: Target) => (t?.kind === 'value' ? t.value : t?.kind === 'range' ? (t.min + t.max) / 2 : undefined)

/** How long one set takes to do: its time target, else reps at a steady pace, else a typical set. */
export function setSeconds(t: Targets): number {
  if (t.time?.kind === 'failure' || t.reps?.kind === 'failure') return ESTIMATE.failureSec
  const time = mid(t.time)
  if (time !== undefined) return time
  const reps = mid(t.reps)
  return reps !== undefined ? reps * ESTIMATE.secPerRep : ESTIMATE.setSec
}

/** Duration, size and per-muscle load of a list of blocks, timed the way the coach runs them. */
export function workoutStats(blocks: Block[], exOf: (id: string) => Ex | undefined): WorkoutStats {
  const used = blocks.filter(b => b.exercises.length > 0)
  const load: Record<string, number> = {}
  const ids = new Set<string>()
  let seconds = 0, sets = 0, open = false
  const credit = (id: string, n: number) => {
    ids.add(id)
    const ex = exOf(id)
    ex?.primaryMuscles.forEach(m => { load[m] = (load[m] ?? 0) + n })
    ex?.secondaryMuscles.forEach(m => { load[m] = (load[m] ?? 0) + n * SECONDARY_CREDIT })
  }
  used.forEach((b, i) => {
    const n = b.exercises.length
    if (b.kind === 'timed') {
      seconds += b.rounds * b.workSec + (b.rounds - 1) * b.restSec
      sets += b.rounds
      // Intervals go round the exercises in turn: plank, climbers, plank, …
      b.exercises.forEach((e, j) => credit(e.exerciseId, Math.ceil((b.rounds - j) / n)))
      return
    }
    const rounds = b.rounds ?? ESTIMATE.openRounds
    if (b.rounds === null) open = true
    const perRound = b.exercises.reduce((s, e) => s + setSeconds(e.targets), 0) + (n - 1) * b.restBetweenSec
    // The coach rests after every round, including the last when another block follows.
    seconds += rounds * perRound + (rounds - 1 + (i < used.length - 1 ? 1 : 0)) * b.restAfterRoundSec
    sets += rounds * n
    b.exercises.forEach(e => credit(e.exerciseId, rounds))
  })
  const levels: Record<string, Level> = {}
  for (const [m, n] of Object.entries(load)) if (n > 0) levels[m] = n <= WORKOUT_LEVELS.low ? 1 : n <= WORKOUT_LEVELS.mid ? 2 : 3
  return { seconds: Math.round(seconds), exercises: ids.size, sets, open, load, levels }
}

/** "45 min", "1 h 10 min". */
export const durationLabel = (sec: number) => {
  const m = Math.max(1, Math.round(sec / 60))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`
}
