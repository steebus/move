import { describe, expect, test } from 'vitest'
import type { Block } from '../../convex/schema'
import { exerciseKind, filterWorkouts, generateRun, kindOfBlocks, offers, runFinisher, sessionKind, workoutKind } from './activity'

const ex = {
  bench: { equipment: 'Barbell' },
  pullup: { equipment: 'Bodyweight' },
  hang: { equipment: 'Hangboard' },
  wall: { equipment: 'Climbing wall' },
  run: { equipment: 'Running' },
  treadmill: { equipment: 'Treadmill', activity: 'run' as const },
}
const exOf = (id: string) => ex[id as keyof typeof ex]
const blocks = (...ids: string[]): Block[] =>
  ids.map(id => ({ kind: 'standard', exercises: [{ exerciseId: id as never, targets: {} }], rounds: 3, restBetweenSec: 0, restAfterRoundSec: 60 }))

describe('exercise kinds', () => {
  test('from equipment, unless the exercise says', () => {
    expect(exerciseKind(ex.bench)).toBe('workout')
    expect(exerciseKind(ex.hang)).toBe('climb')
    expect(exerciseKind(ex.run)).toBe('run')
    expect(exerciseKind(ex.treadmill)).toBe('run')
  })
  test('each kind offers its own; a climb also takes wall-side bodyweight work; mixed takes all', () => {
    expect(offers('workout', ex.bench)).toBe(true)
    expect(offers('workout', ex.run)).toBe(false)
    expect(offers('run', ex.treadmill)).toBe(true)
    expect(offers('run', ex.bench)).toBe(false)
    expect(offers('climb', ex.wall)).toBe(true)
    expect(offers('climb', ex.pullup)).toBe(true)
    expect(offers('climb', ex.bench)).toBe(false)
    expect(Object.values(ex).every(e => offers('mixed', e))).toBe(true)
  })
})

describe('workout kinds', () => {
  test('one kind throughout is that kind; none is a workout', () => {
    expect(kindOfBlocks(blocks('bench', 'pullup'), exOf)).toBe('workout')
    expect(kindOfBlocks(blocks('run'), exOf)).toBe('run')
    expect(kindOfBlocks([], exOf)).toBe('workout')
  })
  test('climbing with pull-ups is still a climb; lifts with a run are mixed', () => {
    expect(kindOfBlocks(blocks('wall', 'hang', 'pullup'), exOf)).toBe('climb')
    expect(kindOfBlocks(blocks('bench', 'run'), exOf)).toBe('mixed')
    expect(kindOfBlocks(blocks('wall', 'bench'), exOf)).toBe('mixed')
  })
  test('a saved kind wins over the exercises', () => {
    expect(workoutKind({ kind: 'mixed', blocks: blocks('bench') }, exOf)).toBe('mixed')
    expect(workoutKind({ blocks: blocks('hang') }, exOf)).toBe('climb')
  })
  test('sessions: runs and climbs by type, coached ones by their workout', () => {
    expect(sessionKind('run', undefined)).toBe('run')
    expect(sessionKind('climb', 'workout')).toBe('climb')
    expect(sessionKind('strength', 'mixed')).toBe('mixed')
    expect(sessionKind('strength', undefined)).toBe('workout')
  })
})

describe('filterWorkouts', () => {
  const list = [
    { name: 'Push', kind: 'workout' as const },
    { name: 'Tempo', kind: 'run' as const, favourite: true },
    { name: 'Arms', kind: 'workout' as const, favourite: true },
    { name: 'Boulders', kind: 'climb' as const },
  ]
  test('favourites first, then by name', () => {
    expect(filterWorkouts(list, { kind: 'all', favourites: false, q: '' }).map(w => w.name)).toEqual(['Arms', 'Tempo', 'Boulders', 'Push'])
  })
  test('by kind, favourites only and search', () => {
    expect(filterWorkouts(list, { kind: 'workout', favourites: false, q: '' }).map(w => w.name)).toEqual(['Arms', 'Push'])
    expect(filterWorkouts(list, { kind: 'all', favourites: true, q: '' }).map(w => w.name)).toEqual(['Arms', 'Tempo'])
    expect(filterWorkouts(list, { kind: 'all', favourites: false, q: 'bou' }).map(w => w.name)).toEqual(['Boulders'])
  })
})

describe('runs', () => {
  const lib = [{ _id: 'r', name: 'Run' }, { _id: 'i', name: 'Run intervals' }]
  test('speed is repeats between a warm-up and cool-down', () => {
    const b = generateRun(lib, 'strength')
    expect(b.map(x => x.exercises[0].exerciseId)).toEqual(['r', 'i', 'r'])
    expect(b[1].kind === 'standard' && b[1].rounds).toBe(6)
    expect(b[1].exercises[0].targets.distance).toEqual({ kind: 'value', value: 400 })
  })
  test('distance is one long run; no Run exercise, no run', () => {
    expect(generateRun(lib, 'endurance')[0].exercises[0].targets.distance).toEqual({ kind: 'value', value: 10000 })
    expect(generateRun([], 'hypertrophy')).toEqual([])
  })
  test('a finisher prefers repeats, else an easy kilometre', () => {
    expect(runFinisher(lib)?.exercises[0].exerciseId).toBe('i')
    expect(runFinisher([lib[0]])?.exercises[0].targets.distance).toEqual({ kind: 'value', value: 1000 })
    expect(runFinisher([])).toBeUndefined()
  })
})
