import type { Goal, Targets } from '../../convex/schema'
import { type Last, suggestTargets } from './load'

type Ex = { _id: string; name: string; primaryMuscles: string[]; secondaryMuscles: string[]; pattern: string; type: string; favourite?: boolean }

/**
 * Exercises that share a main muscle with `ex`, closest first: the most main muscles in common and the fewest
 * others, then the same movement, compound for compound, favourites, and helper muscles in common.
 */
export function alternatives<E extends Ex>(ex: Ex, list: readonly E[]): E[] {
  const both = (a: string[], b: string[]) => a.filter(m => b.includes(m)).length
  const fit = (e: Ex) => both(e.primaryMuscles, ex.primaryMuscles) / new Set([...e.primaryMuscles, ...ex.primaryMuscles]).size
  const same = (e: Ex) => Number(e.pattern === ex.pattern) * 2 + Number(e.type === ex.type)
  return list.filter(e => e._id !== ex._id && fit(e) > 0).sort((a, b) =>
    fit(b) - fit(a) || same(b) - same(a) || Number(!!b.favourite) - Number(!!a.favourite)
    || both(b.secondaryMuscles, ex.secondaryMuscles) - both(a.secondaryMuscles, ex.secondaryMuscles) || a.name.localeCompare(b.name))
}

/** Targets for the stand-in: the reps, time and distance you'd set, where it tracks them, and a weight of its own. */
export function swapTargets(was: Targets, to: { tracks: string[]; pattern: string }, goal: Goal, last: Last | undefined, now = Date.now()): Targets {
  const kept = (['reps', 'time', 'distance'] as const).filter(k => was[k] && to.tracks.includes(k)).map(k => [k, was[k]])
  return { ...suggestTargets(to, goal, last, now), ...Object.fromEntries(kept) }
}
