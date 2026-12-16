import { expect, test } from 'vitest'
import { lapBest } from './moments'

const s = (v: object) => ({ toFailure: false, ...v })

test('lapBest calls out the set that beats every earlier set of the exercise this session', () => {
  expect(lapBest(s({ weight: 60, reps: 8 }), [s({ weight: 50, reps: 8 }), s({ weight: 55, reps: 8 })])).toBe('Heaviest set today')
  expect(lapBest(s({ weight: 50, reps: 10 }), [s({ weight: 50, reps: 8 })])).toBe('Most reps today')
  expect(lapBest(s({ seconds: 45 }), [s({ seconds: 30 })])).toBe('Longest hold today')
  expect(lapBest(s({ distance: 400, seconds: 80 }), [s({ distance: 400, seconds: 90 })])).toBe('Fastest today')
})

test('lapBest stays quiet for the first set, ties and weaker sets', () => {
  expect(lapBest(s({ weight: 60, reps: 8 }), [])).toBeNull()
  expect(lapBest(s({ weight: 60, reps: 8 }), [s({ weight: 60, reps: 8 })])).toBeNull()
  expect(lapBest(s({ weight: 40, reps: 12 }), [s({ weight: 60, reps: 8 })])).toBeNull()
})
