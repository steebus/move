import { describe, expect, test } from 'vitest'
import { shortSet, workoutGrid } from './circuit'

const block = { kind: 'standard' as const, rounds: null, restBetweenSec: 30, restAfterRoundSec: 90, exercises: [{ exerciseId: 'curl' as never, targets: {} }, { exerciseId: 'press' as never, targets: {} }] }
const set = (exerciseId: string, round: number, reps = 10, weight?: number) => ({ clientId: `${exerciseId}${round}`, completedAt: round, exerciseId, blockIndex: 0, round, reps, weight, toFailure: false })

describe('shortSet', () => {
  test('reps and weight', () => expect(shortSet({ reps: 10, weight: 12.5, toFailure: false })).toBe('10 × 12.5'))
  test('reps only', () => expect(shortSet({ reps: 15, toFailure: false })).toBe('15'))
  test('time', () => expect(shortSet({ seconds: 45, toFailure: false })).toBe('45 s'))
  test('to failure is marked', () => expect(shortSet({ reps: 8, weight: 30, toFailure: true })).toBe('8 × 30 F'))
})

describe('workoutGrid', () => {
  const text = (g: ReturnType<typeof workoutGrid>) => g.rows.map(r => r.cells.map(c => (c ? shortSet(c) : c)))
  const other = { ...block, rounds: 3, exercises: [{ exerciseId: 'curl' as never, targets: {} }] }
  test('a row per exercise in every block, each filled from its own block', () => {
    const g = workoutGrid([block, other], [set('curl', 1, 10, 12.5), set('press', 1, 8, 30), { ...set('curl', 2, 5), blockIndex: 1 }], { blockIndex: 0, exerciseIndex: 0, round: 2 })
    expect(text(g)).toEqual([['10 × 12.5', null, null], ['8 × 30', null, null], [null, '5', null]])
    expect(g.rows.map(r => [r.label, r.startsBlock])).toEqual([['A1', true], ['A2', false], ['B', true]])
    expect([g.rounds, g.current]).toEqual([3, { row: 0, round: 2 }])
  })
  test('an open block shows one more round than reached; a fixed one exactly its rounds', () => {
    const at = { blockIndex: 0, exerciseIndex: 0, round: 3 }
    expect(workoutGrid([block], [], at).rows[0]).toMatchObject({ label: '', openRound: 4, cells: [null, null, null, null] })
    expect(workoutGrid([other], [], at).rows[0]).toMatchObject({ openRound: null, cells: [null, null, null] })
  })
  test('in a timed block the exercises take turns', () => {
    const tabata = { kind: 'timed' as const, rounds: 4, workSec: 20, restSec: 10, exercises: block.exercises }
    expect(text(workoutGrid([tabata], [], null))).toEqual([[null, undefined, null, undefined], [undefined, null, undefined, null]])
  })
  test('empty blocks are skipped, and at the end nothing is current', () =>
    expect(workoutGrid([{ ...block, exercises: [] }, other], [], null)).toMatchObject({ rows: [{ key: '1-0', label: '' }], current: null }))
})
