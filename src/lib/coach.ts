import type { Block } from '../../convex/schema'

export type Position = { blockIndex: number; exerciseIndex: number; round: number } // round is 1-based
export type Step =
  | { kind: 'set'; at: Position } // standard block: waiting for Done set
  | { kind: 'work'; at: Position; seconds: number } // timed block: runs by itself
  | { kind: 'rest'; seconds: number; next: Step } // never emitted for 0 seconds
  | { kind: 'roundEnd'; at: Position } // open block: ask "another round" / "next block"
  | { kind: 'done' }
export type Choice = 'anotherRound' | 'nextBlock'

const rest = (seconds: number, next: Step): Step => (seconds > 0 ? { kind: 'rest', seconds, next } : next)

function startOf(blocks: Block[], blockIndex: number, round = 1, exerciseIndex = 0): Step {
  const b = blocks[blockIndex]
  const at = { blockIndex, exerciseIndex, round }
  return b.kind === 'timed' ? { kind: 'work', at, seconds: b.workSec } : { kind: 'set', at }
}

function blockFrom(blocks: Block[], from: number): Step {
  for (let i = from; i < blocks.length; i++) if (blocks[i].exercises.length > 0) return startOf(blocks, i)
  return { kind: 'done' }
}

export const firstStep = (blocks: Block[]): Step => blockFrom(blocks, 0)

/** The step after the set (or work interval) at `at` was done or skipped. */
export function nextStep(blocks: Block[], at: Position, choice?: Choice): Step {
  const b = blocks[at.blockIndex]
  if (!b) return { kind: 'done' }

  if (b.kind === 'timed') {
    if (at.round >= b.rounds) return blockFrom(blocks, at.blockIndex + 1)
    const round = at.round + 1
    return rest(b.restSec, startOf(blocks, at.blockIndex, round, (round - 1) % b.exercises.length))
  }

  if (at.exerciseIndex < b.exercises.length - 1) {
    return rest(b.restBetweenSec, startOf(blocks, at.blockIndex, at.round, at.exerciseIndex + 1))
  }
  const another = b.rounds === null ? choice === 'anotherRound' : choice !== 'nextBlock' && at.round < b.rounds
  if (b.rounds === null && !choice) return { kind: 'roundEnd', at }
  if (another) return rest(b.restAfterRoundSec, startOf(blocks, at.blockIndex, at.round + 1))
  const after = blockFrom(blocks, at.blockIndex + 1)
  return after.kind === 'done' ? after : rest(b.restAfterRoundSec, after)
}

export function isLastRound(blocks: Block[], at: Position): boolean {
  const b = blocks[at.blockIndex]
  return !!b && b.rounds !== null && at.round >= b.rounds
}
