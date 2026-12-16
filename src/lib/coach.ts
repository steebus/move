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
    if (at.round >= b.rounds) return toNextBlock(blocks, at.blockIndex, b.restAfterBlockSec ?? 0)
    const round = at.round + 1
    return rest(b.restSec, startOf(blocks, at.blockIndex, round, (round - 1) % b.exercises.length))
  }

  if (at.exerciseIndex < b.exercises.length - 1) {
    return rest(b.restBetweenSec, startOf(blocks, at.blockIndex, at.round, at.exerciseIndex + 1))
  }
  const another = b.rounds === null ? choice === 'anotherRound' : choice !== 'nextBlock' && at.round < b.rounds
  if (b.rounds === null && !choice) return { kind: 'roundEnd', at }
  if (another) return rest(b.restAfterRoundSec, startOf(blocks, at.blockIndex, at.round + 1))
  return toNextBlock(blocks, at.blockIndex, b.restAfterBlockSec ?? b.restAfterRoundSec)
}

function toNextBlock(blocks: Block[], from: number, seconds: number): Step {
  const after = blockFrom(blocks, from + 1)
  return after.kind === 'done' ? after : rest(seconds, after)
}

/** Blocks with the workout-wide rest between blocks filled in where a block has none of its own. */
export const withBlockRest = (blocks: Block[], seconds: number | undefined): Block[] =>
  seconds === undefined ? blocks : blocks.map(b => ({ ...b, restAfterBlockSec: b.restAfterBlockSec ?? seconds }))

export function isLastRound(blocks: Block[], at: Position): boolean {
  const b = blocks[at.blockIndex]
  return !!b && b.rounds !== null && at.round >= b.rounds
}

export type Alert = { at: number; title: string; body?: string; endsAt?: number } // endsAt: when the timer this change starts runs out

/**
 * The timer changes still to come from a running rest or work interval that ends at `endsAt`: one alert per
 * change, until the coach needs a tap (a set, a round-end choice, the end). Lets the phone keep time with
 * notifications while the app is in the background. `limit` caps a long Tabata.
 */
export function timerAlerts(blocks: Block[], step: Step, endsAt: number, nameOf: (at: Position) => string, limit = 40): Alert[] {
  const out: Alert[] = []
  let s = step
  let at = endsAt
  while ((s.kind === 'rest' || s.kind === 'work') && out.length < limit) {
    const next: Step = s.kind === 'rest' ? s.next : nextStep(blocks, s.at)
    const title =
      next.kind === 'work' ? `Go: ${nameOf(next.at)}`
      : next.kind === 'rest' ? `Rest ${next.seconds} s`
      : next.kind === 'set' ? `Rest over: ${nameOf(next.at)}`
      : next.kind === 'roundEnd' ? 'Round done'
      : 'Blocks done'
    const body = next.kind === 'work' ? `Interval ${next.at.round} · ${next.seconds} s` : next.kind === 'rest' && next.next.kind !== 'done' ? `Then ${describeAfter(next.next, nameOf)}` : undefined
    const endsAt = next.kind === 'rest' || next.kind === 'work' ? at + next.seconds * 1000 : undefined
    out.push({ at, title, body, endsAt })
    if (endsAt !== undefined) at = endsAt
    s = next
  }
  return out
}

const describeAfter = (s: Step, nameOf: (at: Position) => string) =>
  s.kind === 'set' || s.kind === 'work' ? nameOf(s.at) : s.kind === 'roundEnd' ? 'end of round' : 'more'

const posOf = (s: Step): Position | null =>
  s.kind === 'rest' ? posOf(s.next) : s.kind === 'set' || s.kind === 'work' ? s.at : null

/** The exercise coming up: after a rest, the one it leads to; after a set or interval, the next one; null at the end. */
export function upNextAt(blocks: Block[], step: Step): Position | null {
  if (step.kind === 'rest') return posOf(step.next)
  if (step.kind === 'set' || step.kind === 'work') return posOf(nextStep(blocks, step.at))
  return null
}
