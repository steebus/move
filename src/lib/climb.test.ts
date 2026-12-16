import { expect, test } from 'vitest'
import { COLOURS, isHard, pyramid, summary, withCount } from './climb'

const top = (colour: string, first = false) => ({ grade: colour, first })

test('gym colours run easiest to hardest; green and up are the ones that count as projects', () => {
  expect(COLOURS.map(c => c.key)).toEqual(['blue', 'purple', 'green', 'orange', 'red'])
  expect(['blue', 'purple', 'green', 'red'].map(isHard)).toEqual([false, false, true, true])
})

test('summary: warm-up tops, first and repeat tops on green and up, hardest first top', () => {
  const s = summary([top('blue'), top('purple'), top('green', true), top('orange'), top('green'), top('orange', true), top('red')], 3)
  expect(s).toEqual({ tops: 7, warmups: 2, firsts: 2, repeats: 3, hardestFirst: 'orange', hardest: 'red', laps: 3 })
})

test('a first top on a warm-up colour counts as a warm-up', () => expect(summary([top('blue', true)])).toMatchObject({ warmups: 1, firsts: 0 }))

test('older V-grade problems are ignored', () =>
  expect(summary([{ grade: 'V4', attempts: 2, sent: true } as never])).toMatchObject({ tops: 0, hardest: undefined }))

test('pyramid: first and repeat tops per colour, hardest first, green and up only', () => {
  expect(pyramid([[top('blue'), top('green', true), top('green')], [top('orange', true)]]))
    .toEqual([{ colour: 'orange', first: 1, repeat: 0 }, { colour: 'green', first: 1, repeat: 1 }])
})

test('withCount adds at the end and removes the latest matching tops', () => {
  const tops = [{ grade: 'green', first: true }, { grade: 'blue' }, { grade: 'green', first: false }, { grade: 'green', first: true }]
  expect(withCount(tops, 'green', true, 1)).toEqual(tops.slice(0, 3))
  expect(withCount(tops, 'green', false, 2)).toEqual([...tops, { grade: 'green', first: false }])
  expect(withCount(tops, 'blue', false, 0)).toEqual([tops[0], tops[2], tops[3]])
  expect(withCount([], 'blue', true, 1)).toEqual([{ grade: 'blue', first: false }])
})
