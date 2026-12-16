import { describe, expect, it, test } from 'vitest'
import type { Block } from '../../convex/schema'
import { firstStep, isLastRound, nextStep, type Position, timerAlerts, upNextAt, withBlockRest } from './coach'

const ex = (n: number) => Array.from({ length: n }, (_, i) => ({ exerciseId: `e${i}` as never, targets: {} }))
const std = (n: number, rounds: number | null, between = 30, after = 90): Block =>
  ({ kind: 'standard', exercises: ex(n), rounds, restBetweenSec: between, restAfterRoundSec: after })
const timed = (n: number, rounds: number, work = 20, rest = 10): Block =>
  ({ kind: 'timed', exercises: ex(n), rounds, workSec: work, restSec: rest })
const at = (blockIndex: number, exerciseIndex: number, round: number): Position => ({ blockIndex, exerciseIndex, round })
const set = (b: number, e: number, r: number) => ({ kind: 'set' as const, at: at(b, e, r) })

describe('straight sets', () => {
  const blocks = [std(1, 3, 90, 90)]
  test('starts at the first set', () => expect(firstStep(blocks)).toEqual(set(0, 0, 1)))
  test('rests then repeats', () => expect(nextStep(blocks, at(0, 0, 1))).toEqual({ kind: 'rest', seconds: 90, next: set(0, 0, 2) }))
  test('done after the last round', () => expect(nextStep(blocks, at(0, 0, 3))).toEqual({ kind: 'done' }))
})

describe('open 4-exercise circuit', () => {
  const blocks = [std(4, null, 30, 90)]
  test('moves to the next exercise in the round', () =>
    expect(nextStep(blocks, at(0, 1, 1))).toEqual({ kind: 'rest', seconds: 30, next: set(0, 2, 1) }))
  test('asks at the end of a round', () => expect(nextStep(blocks, at(0, 3, 1))).toEqual({ kind: 'roundEnd', at: at(0, 3, 1) }))
  test('another round goes back to the first exercise', () =>
    expect(nextStep(blocks, at(0, 3, 1), 'anotherRound')).toEqual({ kind: 'rest', seconds: 90, next: set(0, 0, 2) }))
  test('next block on the last block is done', () => expect(nextStep(blocks, at(0, 3, 1), 'nextBlock')).toEqual({ kind: 'done' }))
})

test('fixed superset rolls into the next block after its rest', () => {
  const blocks = [std(2, 2, 15, 60), std(1, 3)]
  expect(nextStep(blocks, at(0, 1, 2))).toEqual({ kind: 'rest', seconds: 60, next: set(1, 0, 1) })
})

describe('tabata', () => {
  const blocks = [timed(2, 8)]
  test('starts with work on the first exercise', () =>
    expect(firstStep(blocks)).toEqual({ kind: 'work', at: at(0, 0, 1), seconds: 20 }))
  test('alternates exercises each interval', () =>
    expect(nextStep(blocks, at(0, 0, 1))).toEqual({ kind: 'rest', seconds: 10, next: { kind: 'work', at: at(0, 1, 2), seconds: 20 } }))
  test('done after the last interval', () => expect(nextStep(blocks, at(0, 1, 8))).toEqual({ kind: 'done' }))
  test('goes straight into the next block', () =>
    expect(nextStep([timed(2, 2), std(1, 1)], at(0, 1, 2))).toEqual(set(1, 0, 1)))
})

test('zero rest emits no rest step', () => expect(nextStep([std(2, 1, 0, 0)], at(0, 0, 1))).toEqual(set(0, 1, 1)))
test('skips blocks with no exercises', () => {
  const blocks = [std(0, 3), std(1, 1)]
  expect(firstStep(blocks)).toEqual(set(1, 0, 1))
  expect(nextStep([std(1, 1), std(0, 2), std(1, 1)], at(0, 0, 1))).toEqual({ kind: 'rest', seconds: 90, next: set(2, 0, 1) })
})
test('an empty workout is done', () => expect(firstStep([])).toEqual({ kind: 'done' }))

describe('isLastRound', () => {
  test('true on the final fixed round', () => expect(isLastRound([std(1, 3)], at(0, 0, 3))).toBe(true))
  test('false before it', () => expect(isLastRound([std(1, 3)], at(0, 0, 2))).toBe(false))
  test('false in an open block', () => expect(isLastRound([std(1, null)], at(0, 0, 9))).toBe(false))
})

describe('timerAlerts', () => {
  const name = (at: { exerciseIndex: number }) => ['Plank', 'Climbers'][at.exerciseIndex] ?? 'Curl'
  it('walks a Tabata to its end, one alert per change', () => {
    const blocks: Block[] = [{ kind: 'timed', rounds: 3, workSec: 20, restSec: 10, exercises: ex(2) }]
    const alerts = timerAlerts(blocks, { kind: 'work', at: { blockIndex: 0, exerciseIndex: 0, round: 1 }, seconds: 20 }, 20_000, name)
    expect(alerts.map(a => [a.at, a.title])).toEqual([
      [20_000, 'Rest 10 s'], [30_000, 'Go: Climbers'], [50_000, 'Rest 10 s'], [60_000, 'Go: Plank'], [80_000, 'Blocks done'],
    ])
    // Each change carries when its own timer ends, so one notification can count down to it.
    expect(alerts.map(a => a.endsAt)).toEqual([30_000, 50_000, 60_000, 80_000, undefined])
  })
  it('stops at a set that needs a tap', () => {
    const blocks: Block[] = [{ kind: 'standard', rounds: 3, restBetweenSec: 0, restAfterRoundSec: 90, exercises: ex(1) }]
    const step = nextStep(blocks, { blockIndex: 0, exerciseIndex: 0, round: 1 })
    expect(timerAlerts(blocks, step, 5_000, () => 'Curl')).toEqual([{ at: 5_000, title: 'Rest over: Curl', body: undefined, endsAt: undefined }])
  })
})

test('upNextAt is the exercise after the current one, through rests; nothing after the last', () => {
  const blocks = [std(2, 2, 30, 60)]
  expect(upNextAt(blocks, set(0, 0, 1))).toEqual(at(0, 1, 1))
  expect(upNextAt(blocks, { kind: 'rest', seconds: 30, next: set(0, 1, 1) })).toEqual(at(0, 1, 1))
  expect(upNextAt(blocks, set(0, 1, 2))).toBeNull()
})

test('moving to the next block rests for the block rest when set, else the round rest', () => {
  const a = { ...std(1, 1, 0, 90), restAfterBlockSec: 180 } as Block
  expect(nextStep([a, std(1, 1)], at(0, 0, 1))).toEqual({ kind: 'rest', seconds: 180, next: set(1, 0, 1) })
  expect(nextStep([std(1, 1, 0, 90), std(1, 1)], at(0, 0, 1))).toEqual({ kind: 'rest', seconds: 90, next: set(1, 0, 1) })
  const t = { ...timed(1, 1), restAfterBlockSec: 60 } as Block
  expect(nextStep([t, std(1, 1)], at(0, 0, 1))).toEqual({ kind: 'rest', seconds: 60, next: set(1, 0, 1) })
})

test('withBlockRest fills blocks without their own rest from the workout-wide one', () => {
  const blocks = withBlockRest([std(1, 1), { ...std(1, 1), restAfterBlockSec: 30 } as Block], 120)
  expect(blocks.map(b => b.restAfterBlockSec)).toEqual([120, 30])
  expect(withBlockRest([std(1, 1)], undefined)[0].restAfterBlockSec).toBeUndefined()
})
