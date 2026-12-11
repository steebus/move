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
