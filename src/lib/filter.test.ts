import { expect, test } from 'vitest'
import { filterExercises } from './filter'

const list = [
  { name: 'Bench press', equipment: 'Barbell', primaryMuscles: ['chest'], secondaryMuscles: ['triceps'] },
  { name: 'Dumbbell curl', equipment: 'Dumbbell', primaryMuscles: ['biceps'], secondaryMuscles: ['forearm'] },
  { name: 'Close-grip bench', equipment: 'Barbell', primaryMuscles: ['triceps'], secondaryMuscles: ['chest'] },
]
const names = (f: Parameters<typeof filterExercises>[1]) => filterExercises(list, f).map(e => e.name)

test('no filter keeps everything', () => expect(names({})).toHaveLength(3))
test('text matches name or muscle label, any case', () => {
  expect(names({ q: 'BENCH' })).toEqual(['Bench press', 'Close-grip bench'])
  expect(names({ q: 'bicep' })).toEqual(['Dumbbell curl'])
})
test('muscle matches primary first, then secondary', () => expect(names({ muscle: 'triceps' })).toEqual(['Close-grip bench', 'Bench press']))
test('equipment and muscle combine', () => expect(names({ muscle: 'chest', equipment: 'Barbell' })).toEqual(['Bench press', 'Close-grip bench']))

const more = [
  ...list,
  { name: 'Run', equipment: 'Running', primaryMuscles: ['quadriceps'], secondaryMuscles: [], favourite: true },
  { name: 'Max hangs', equipment: 'Hangboard', primaryMuscles: ['forearm'], secondaryMuscles: [] },
  { name: 'Pull-ups', equipment: 'Bodyweight', primaryMuscles: ['upper-back'], secondaryMuscles: [] },
]
const of = (f: Parameters<typeof filterExercises>[1]) => filterExercises(more, f).map(e => e.name)
test('favourites first, or only favourites', () => {
  expect(of({})[0]).toBe('Run')
  expect(of({ favourites: true })).toEqual(['Run'])
})
test('an activity kind offers only its exercises', () => {
  expect(of({ kind: 'run' })).toEqual(['Run'])
  expect(of({ kind: 'climb' })).toEqual(['Max hangs', 'Pull-ups'])
  expect(of({ kind: 'workout' })).not.toContain('Run')
  expect(of({ kind: 'mixed' })).toHaveLength(6)
})
