import { describe, expect, it } from 'vitest'
import type { Block } from '../../convex/schema'
import { durationLabel, setSeconds, workoutStats } from './workoutStats'

const ex: Record<string, { primaryMuscles: string[]; secondaryMuscles: string[] }> = {
  curl: { primaryMuscles: ['biceps'], secondaryMuscles: ['forearm'] },
  squat: { primaryMuscles: ['quadriceps', 'gluteal'], secondaryMuscles: [] },
  plank: { primaryMuscles: ['abs'], secondaryMuscles: [] },
}
const of = (id: string) => ex[id]
const reps = (n: number) => ({ reps: { kind: 'value' as const, value: n } })

describe('setSeconds', () => {
  it('uses the time target, then reps, then a typical set', () => {
    expect(setSeconds({ time: { kind: 'range', min: 20, max: 40 } })).toBe(30)
    expect(setSeconds(reps(10))).toBe(30)
    expect(setSeconds({})).toBe(40)
    expect(setSeconds({ reps: { kind: 'failure' } })).toBe(45)
  })
})

describe('workoutStats', () => {
  it('times a superset with rests between exercises and rounds', () => {
    const b: Block = { kind: 'standard', rounds: 3, restBetweenSec: 30, restAfterRoundSec: 90, exercises: [
      { exerciseId: 'curl' as never, targets: reps(10) }, { exerciseId: 'squat' as never, targets: reps(10) }] }
    const s = workoutStats([b], of)
    // per round: 30 + 30 + 30 rest; 3 rounds; 2 rests after rounds (none after the last block)
    expect(s.seconds).toBe(3 * 90 + 2 * 90)
    expect(s.exercises).toBe(2)
    expect(s.sets).toBe(6)
    expect(s.load).toEqual({ biceps: 3, forearm: 1.5, quadriceps: 3, gluteal: 3 })
    expect(s.levels.biceps).toBe(1)
  })

  it('rests after the last round when another block follows, and guesses open blocks', () => {
    const a: Block = { kind: 'standard', rounds: null, restBetweenSec: 0, restAfterRoundSec: 60, exercises: [{ exerciseId: 'curl' as never, targets: {} }] }
    const t: Block = { kind: 'timed', rounds: 8, workSec: 20, restSec: 10, exercises: [{ exerciseId: 'plank' as never, targets: {} }, { exerciseId: 'squat' as never, targets: {} }] }
    const s = workoutStats([a, t], of)
    expect(s.open).toBe(true)
    expect(s.seconds).toBe(3 * 40 + 3 * 60 + 8 * 20 + 7 * 10)
    expect(s.load.abs).toBe(4)
    expect(s.load.quadriceps).toBe(4)
    expect(s.sets).toBe(11)
  })

  it('grades a muscle heavier the more sets hit it', () => {
    const b: Block = { kind: 'standard', rounds: 8, restBetweenSec: 0, restAfterRoundSec: 60, exercises: [{ exerciseId: 'curl' as never, targets: {} }] }
    expect(workoutStats([b], of).levels).toEqual({ biceps: 3, forearm: 2 })
  })

  it('ignores empty blocks and unknown exercises', () => {
    const b: Block = { kind: 'standard', rounds: 3, restBetweenSec: 0, restAfterRoundSec: 60, exercises: [] }
    expect(workoutStats([b], of).seconds).toBe(0)
  })
})

describe('durationLabel', () => {
  it('reads as minutes, then hours', () => {
    expect(durationLabel(45 * 60)).toBe('45 min')
    expect(durationLabel(70 * 60)).toBe('1 h 10 min')
    expect(durationLabel(120 * 60)).toBe('2 h')
  })
})
