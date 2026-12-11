import type { Block } from '../../convex/schema'

export const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

const restAfter = (b: Block) => (b.kind === 'standard' ? b.restAfterRoundSec : b.restSec)

/** Joins blocks into one superset: their exercises back to back, then rest. Timed blocks become sets; rounds are the most of the set blocks (at least 3). */
export function superset(blocks: Block[]): Block {
  const sets = blocks.filter(b => b.kind === 'standard') // a Tabata's intervals aren't rounds
  const rounds = sets.some(b => b.rounds === null) ? null : Math.max(3, ...sets.map(b => b.rounds ?? 0))
  return { kind: 'standard', exercises: blocks.flatMap(b => b.exercises), rounds, restBetweenSec: 0, restAfterRoundSec: restAfter(blocks[0]) }
}
