import { describe, expect, test } from 'vitest'
import { generate } from './generate'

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
const base = { exercises: lib, goal: 'hypertrophy' as const, recent: {}, week: {}, injured: [], e1rm: {}, count: 4 }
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
  // Load is the middle of the goal's %1RM band, rounded down to the plate increment (5 kg for squats).
  test('sets, reps, rest and load come from the goal table', () => {
    const [b] = generate({ ...base, goal: 'strength', areas: ['quadriceps'], e1rm: { Squat: 100 } }).blocks
    expect(b).toMatchObject({ kind: 'standard', rounds: 5, restBetweenSec: 60, restAfterRoundSec: 150 })
    expect(b.exercises[0].targets).toEqual({ reps: { kind: 'range', min: 3, max: 6 }, weight: { kind: 'value', value: 90 } })
  })
  test('no load target without a 1RM, and no reps target for timed work', () => {
    expect(generate({ ...base, areas: ['abs'] }).blocks[0].exercises[0].targets).toEqual({})
    expect(generate({ ...base, areas: ['quadriceps'] }).blocks[0].exercises[0].targets).toEqual({ reps: { kind: 'range', min: 6, max: 12 } })
  })
})
