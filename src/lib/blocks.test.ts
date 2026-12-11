import { expect, test } from 'vitest'
import type { Block } from '../../convex/schema'
import { move, superset } from './blocks'

const ex = (id: string) => ({ exerciseId: id as never, targets: {} })
const std = (ids: string[], rounds: number | null = 3, rest = 90): Block => ({ kind: 'standard', exercises: ids.map(ex), rounds, restBetweenSec: 30, restAfterRoundSec: rest })

test('superset joins blocks in order: exercises back to back, the most rounds, the first block\'s rest after a round', () => {
  const tabata: Block = { kind: 'timed', exercises: [ex('Burpee')], rounds: 8, workSec: 20, restSec: 10 }
  expect(superset([std(['Bench'], 3, 120), std(['Row', 'Curl'], 4), tabata])).toEqual(
    { kind: 'standard', exercises: ['Bench', 'Row', 'Curl', 'Burpee'].map(ex), rounds: 4, restBetweenSec: 0, restAfterRoundSec: 120 })
})

test('an open-ended block makes the superset open-ended', () => expect(superset([std(['A']), std(['B'], null)]).rounds).toBeNull())

test('move swaps with the neighbour and ignores moves off either end', () => {
  expect(move([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
  expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
})
