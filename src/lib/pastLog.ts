import type { Block, Target } from '../../convex/schema'

export type PastSet = {
  exerciseId: string; blockIndex: number; round: number; toFailure: boolean
  reps?: number; weight?: number; seconds?: number; distance?: number
}

// A target becomes the value you'd have logged: a range's top (you met the target), failure → no number.
const val = (t?: Target) => (t?.kind === 'value' ? t.value : t?.kind === 'range' ? t.max : undefined)

/**
 * The sets a workout would have produced if done as written, for logging a past day. Open-ended blocks count
 * as 3 rounds. ponytail: a guess the owner corrects in the session view; no per-block round prompt.
 */
export function setsFromBlocks(blocks: Block[]): PastSet[] {
  return blocks.flatMap((b, blockIndex): PastSet[] => {
    if (b.kind === 'timed') {
      return Array.from({ length: b.rounds }, (_, i) => {
        const e = b.exercises[i % b.exercises.length]
        return { exerciseId: e.exerciseId, blockIndex, round: Math.floor(i / b.exercises.length) + 1, toFailure: false, seconds: b.workSec, reps: val(e.targets.reps), weight: val(e.targets.weight) }
      })
    }
    return Array.from({ length: b.rounds ?? 3 }, (_, r) => b.exercises.map(e => ({
      exerciseId: e.exerciseId, blockIndex, round: r + 1, toFailure: e.targets.reps?.kind === 'failure',
      reps: val(e.targets.reps), weight: val(e.targets.weight), seconds: val(e.targets.time), distance: val(e.targets.distance),
    }))).flat()
  })
}
