import { describe, expect, test } from 'vitest'
import { circuitGrid, shortSet } from './circuit'

const block = { kind: 'standard' as const, rounds: null, restBetweenSec: 30, restAfterRoundSec: 90, exercises: [{ exerciseId: 'curl' as never, targets: {} }, { exerciseId: 'press' as never, targets: {} }] }
const set = (exerciseId: string, round: number, reps = 10, weight?: number) => ({ exerciseId, blockIndex: 0, round, reps, weight, toFailure: false })

describe('shortSet', () => {
  test('reps and weight', () => expect(shortSet({ reps: 10, weight: 12.5, toFailure: false })).toBe('10 × 12.5'))
  test('reps only', () => expect(shortSet({ reps: 15, toFailure: false })).toBe('15'))
  test('time', () => expect(shortSet({ seconds: 45, toFailure: false })).toBe('45 s'))
  test('to failure is marked', () => expect(shortSet({ reps: 8, weight: 30, toFailure: true })).toBe('8 × 30 F'))
})

describe('circuitGrid', () => {
  test('rows per exercise, cells per round, from this block only', () => {
    const g = circuitGrid(block, 0, [set('curl', 1, 10, 12.5), set('press', 1, 8, 30), { ...set('curl', 1), blockIndex: 1 }], { blockIndex: 0, exerciseIndex: 0, round: 2 })
    expect(g.rows.map(r => r.cells)).toEqual([['10 × 12.5', null, null], ['8 × 30', null, null]])
  })
  test('an open block shows one more round than reached, marked open', () => {
    const g = circuitGrid(block, 0, [], { blockIndex: 0, exerciseIndex: 0, round: 3 })
    expect(g.rounds).toBe(4)
    expect(g.open).toBe(true)
  })
  test('a fixed block shows exactly its rounds', () => {
    const g = circuitGrid({ ...block, rounds: 3 }, 0, [], { blockIndex: 0, exerciseIndex: 0, round: 1 })
    expect([g.rounds, g.open]).toEqual([3, false])
  })
  test('the current cell is named', () => {
    const g = circuitGrid(block, 0, [], { blockIndex: 0, exerciseIndex: 1, round: 2 })
    expect(g.current).toEqual({ row: 1, round: 2 })
  })
})
