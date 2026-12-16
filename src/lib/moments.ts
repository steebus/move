import type { SetValues } from './rules'

const max = (xs: (number | undefined)[]) => Math.max(-Infinity, ...xs.map(x => x ?? -Infinity))

/**
 * A "best lap" call-out: the set just done beats every earlier set of the same exercise this session. Heavier wins
 * first; more reps only count at the same or a heavier weight; a timed distance counts when it was quicker.
 */
export function lapBest(v: SetValues, earlier: SetValues[]): string | null {
  if (!earlier.length) return null
  if (v.distance && v.seconds) {
    const same = earlier.filter(e => e.distance === v.distance && e.seconds)
    return same.length && v.seconds < Math.min(...same.map(e => e.seconds!)) ? 'Fastest today' : null
  }
  if (v.weight && v.weight > max(earlier.map(e => e.weight))) return 'Heaviest set today'
  if (v.reps && v.reps > max(earlier.map(e => e.reps)) && (v.weight ?? 0) >= max(earlier.map(e => e.weight ?? 0))) return 'Most reps today'
  if (v.seconds && !v.reps && v.seconds > max(earlier.map(e => e.seconds))) return 'Longest hold today'
  return null
}
