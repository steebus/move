import { expect, test } from 'vitest'
import { alternatives, swapTargets } from './swap'

const ex = (_id: string, primaryMuscles: string[], over = {}) => ({ _id, name: _id, primaryMuscles, secondaryMuscles: [] as string[], pattern: 'push', type: 'compound', ...over })

test('the same main muscles, closest first, and never itself', () => {
  const bench = ex('bench', ['chest'], { secondaryMuscles: ['triceps'] })
  const list = [bench, ex('dips', ['chest', 'triceps']), ex('fly', ['chest'], { type: 'isolation' }), ex('row', ['upper-back'], { secondaryMuscles: ['chest'] }), ex('machine press', ['chest']), ex('db bench', ['chest'], { secondaryMuscles: ['triceps'] })]
  expect(alternatives(bench, list).map(e => e._id)).toEqual(['db bench', 'machine press', 'fly', 'dips'])
})

test('your reps carry over, the old weight does not', () => {
  const was = { reps: { kind: 'range' as const, min: 8, max: 10 }, weight: { kind: 'value' as const, value: 100 } }
  const now = 1_000_000
  expect(swapTargets(was, { tracks: ['reps', 'weight'], pattern: 'push' }, null, { at: now, weight: 30, reps: 8 }, now)).toEqual({ reps: was.reps, weight: { kind: 'value', value: 30 } })
  expect(swapTargets(was, { tracks: ['reps', 'weight'], pattern: 'push' }, null, undefined)).toEqual({ reps: was.reps })
  expect(swapTargets(was, { tracks: ['time'], pattern: 'core' }, null, undefined)).toEqual({})
})
