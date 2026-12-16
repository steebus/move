import { expect, test } from 'vitest'
import type { Block } from '../../convex/schema'
import { bestOf, blockPeak, climbRank, effort, plannedSet, tracked } from './effort'

test('weight and reps score as estimated 1RM against the best', () => {
  const best = { e1rm: 100 * (1 + 3 / 30) }
  expect(effort({ weight: 100, reps: 3 }, best)).toBeCloseTo(1)
  expect(effort({ weight: 60, reps: 10 }, best)!).toBeLessThan(effort({ weight: 100, reps: 3 }, best)!)
})

test('holds score by time, weighted holds by weight × time', () => {
  expect(effort({ seconds: 45 }, { seconds: 30 })).toBe(1.5)
  expect(effort({ seconds: 30, weight: 10 }, { weightSeconds: 200 })).toBe(1.5)
})

test('reps only scores against most reps', () => {
  expect(effort({ reps: 12 }, { reps: 10 })).toBe(1.2)
})

test('a set with nothing to score, or no best, gets no score', () => {
  expect(effort({}, { e1rm: 100 })).toBeNull()
  expect(effort({ reps: 0 }, { reps: 10 })).toBeNull()
  expect(effort({ reps: 5 }, {})).toBeNull()
})

test('bestOf takes the best of each measure', () => {
  expect(bestOf([{ weight: 100, reps: 1 }, { seconds: 40 }, { seconds: 20, weight: 5 }])).toEqual({ e1rm: 100, seconds: 40, weightSeconds: 100 })
})

test('climb colours rank blue 1 to red 5, V-grades 0', () => {
  expect([climbRank('blue'), climbRank('red'), climbRank('V4')]).toEqual([1, 5, 0])
})

test('plannedSet takes the middle of ranges and leaves out failure', () => {
  expect(plannedSet({ reps: { kind: 'range', min: 8, max: 12 }, weight: { kind: 'value', value: 50 } })).toEqual({ reps: 10, weight: 50 })
  expect(plannedSet({ reps: { kind: 'failure' } })).toEqual({})
})

test('blockPeak is the highest planned load in the block, null when nothing scores', () => {
  const block = { kind: 'standard', rounds: 3, restBetweenSec: 0, restAfterRoundSec: 60, exercises: [
    { exerciseId: 'a', targets: { reps: { kind: 'value', value: 1 }, weight: { kind: 'value', value: 90 } } },
    { exerciseId: 'b', targets: { reps: { kind: 'value', value: 12 } } },
  ] } as unknown as Block
  expect(blockPeak(block, { a: { e1rm: 100 }, b: { reps: 10 } })).toBeCloseTo(1.2)
  expect(blockPeak(block, {})).toBeNull()
})

test('tracked drops targets for measures the exercise no longer tracks', () => {
  expect(tracked({ reps: { kind: 'value', value: 5 }, weight: { kind: 'value', value: 80 } }, ['reps'])).toEqual({ reps: { kind: 'value', value: 5 } })
})
