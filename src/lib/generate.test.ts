import { describe, expect, test } from 'vitest'
import { generate, generateClimbing } from './generate'

const ex = (id: string, primary: string[], type: 'compound' | 'isolation', pattern: string, tracks = ['reps', 'weight'], secondary: string[] = []) =>
  ({ _id: id, name: id, primaryMuscles: primary, secondaryMuscles: secondary, type, pattern, tracks, equipment: 'Barbell' })
const lib = [
  ex('Curl', ['biceps'], 'isolation', 'pull'),
  ex('Bench', ['chest'], 'compound', 'push', undefined, ['triceps']),
  ex('Fly', ['chest'], 'isolation', 'push'),
  ex('Row', ['upper-back'], 'compound', 'pull', undefined, ['biceps']),
  ex('Squat', ['quadriceps'], 'compound', 'squat'),
  ex('Plank', ['abs'], 'isolation', 'core', ['time']),
]
const base = { exercises: lib, goal: 'hypertrophy' as const, recent: {}, week: {}, injured: [], last: {}, now: 1000, count: 4 }
const names = (r: ReturnType<typeof generate>) => r.blocks.map(b => b.exercises[0].exerciseId)

describe('generate', () => {
  test('picked areas, compounds before isolation, one exercise per block', () => {
    expect(names(generate({ ...base, areas: ['chest', 'biceps'] }))).toEqual(['Bench', 'Curl', 'Fly'])
  })
  test('muscles trained in the last 48 hours are rested', () => {
    const r = generate({ ...base, areas: ['chest', 'biceps'], recent: { chest: 3 } })
    expect(names(r)).toEqual(['Curl'])
    expect(r.rested).toEqual(['chest'])
  })
  test('anything touching an injured area is left out, secondary muscles included', () => {
    expect(names(generate({ ...base, areas: ['upper-back', 'chest'], injured: ['biceps', 'triceps'] }))).toEqual(['Fly'])
  })
  test('under-trained mode targets the muscles with the fewest sets this week', () => {
    const week = { chest: 12, 'upper-back': 12, biceps: 12, triceps: 12, quadriceps: 2, abs: 12 }
    expect(names(generate({ ...base, areas: 'undertrained', week, count: 1 }))).toEqual(['Squat'])
  })
  // Load comes from src/lib/load.ts: last time's estimated 1RM at the goal's %, down to the plate step.
  test('sets, reps, rest and load come from the goal table', () => {
    const [b] = generate({ ...base, goal: 'strength', areas: ['quadriceps'], last: { Squat: { at: 1000, weight: 100, reps: 1 } } }).blocks
    expect(b).toMatchObject({ kind: 'standard', rounds: 5, restBetweenSec: 60, restAfterRoundSec: 150 })
    expect(b.exercises[0].targets).toEqual({ reps: { kind: 'range', min: 3, max: 6 }, weight: { kind: 'value', value: 85 } })
  })
  test('shuffle varies the pick among equally good exercises, and never puts isolation before a compound', () => {
    const more = [...lib, ex('Dip', ['chest'], 'compound', 'push')]
    const seq = [0.9, 0.5, 0.1]
    const r = generate({ ...base, exercises: more, areas: ['chest'], count: 1, random: () => seq.shift() ?? 0 })
    expect(names(r)).toEqual(['Dip'])
    expect(names(generate({ ...base, exercises: more, areas: ['chest'], count: 1 }))).toEqual(['Bench'])
  })
  test('no load target without a last time, and no reps target for timed work', () => {
    expect(generate({ ...base, areas: ['abs'] }).blocks[0].exercises[0].targets).toEqual({})
    expect(generate({ ...base, areas: ['quadriceps'] }).blocks[0].exercises[0].targets).toEqual({ reps: { kind: 'range', min: 6, max: 12 } })
  })
})

describe('generateClimbing', () => {
  const climb = (name: string, primary = ['forearm'], tracks = ['reps']) =>
    ({ _id: name, name, primaryMuscles: primary, secondaryMuscles: ['biceps'], type: 'compound', pattern: 'pull', tracks, equipment: 'Climbing wall' })
  const gym = [climb('Easy boulders'), climb('Hard boulders'), climb('Max hangs', ['forearm'], ['time', 'weight']), climb('Pull-ups', ['upper-back'], ['reps', 'weight']), climb('Push-ups', ['chest'])]
  const input = { exercises: gym, goal: 'strength' as const, injured: [], last: {}, now: 0, count: 6 }

  test('follows the plan in order, skipping what the library lacks', () => {
    const r = generateClimbing(input)
    expect(r.blocks.map(b => b.exercises[0].exerciseId)).toEqual(['Easy boulders', 'Hard boulders', 'Max hangs', 'Pull-ups', 'Push-ups'])
    expect(r.skipped).toContain('Campus ladders')
    expect(r.blocks[1]).toMatchObject({ kind: 'standard', rounds: 5, restAfterRoundSec: 180 })
    expect(r.blocks[2].exercises[0].targets.time).toEqual({ kind: 'value', value: 10 })
  })

  test('stops at the count and leaves out injured areas', () => {
    expect(generateClimbing({ ...input, count: 2 }).blocks).toHaveLength(2)
    const r = generateClimbing({ ...input, injured: ['biceps'] })
    expect(r.blocks).toHaveLength(0)
  })

  test('endurance runs a Tabata on the circuit wall', () => {
    const r = generateClimbing({ ...input, goal: 'endurance', exercises: [...gym, climb('Circuit wall', ['forearm'], ['time'])] })
    expect(r.blocks.some(b => b.kind === 'timed' && b.exercises[0].exerciseId === ('Circuit wall' as never))).toBe(true)
  })
})
