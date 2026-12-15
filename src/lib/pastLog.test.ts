import { expect, test } from 'vitest'
import type { Block } from '../../convex/schema'
import { setsFromBlocks } from './pastLog'

const ex = (id: string, targets: object) => ({ exerciseId: id as never, targets })

test('standard block: rounds × exercises, ranges log their top, failure flags', () => {
  const b: Block = { kind: 'standard', rounds: 2, restBetweenSec: 0, restAfterRoundSec: 0, exercises: [
    ex('a', { reps: { kind: 'range', min: 8, max: 12 }, weight: { kind: 'value', value: 60 } }),
    ex('b', { reps: { kind: 'failure' } }),
  ] }
  const sets = setsFromBlocks([b])
  expect(sets).toHaveLength(4)
  expect(sets[0]).toMatchObject({ exerciseId: 'a', round: 1, reps: 12, weight: 60, toFailure: false })
  expect(sets[1]).toMatchObject({ exerciseId: 'b', round: 1, reps: undefined, toFailure: true })
  expect(sets[3]).toMatchObject({ exerciseId: 'b', round: 2 })
})

test('open block counts as 3 rounds; timed block cycles exercises per interval', () => {
  const open: Block = { kind: 'standard', rounds: null, restBetweenSec: 0, restAfterRoundSec: 0, exercises: [ex('a', {})] }
  const timed: Block = { kind: 'timed', rounds: 4, workSec: 20, restSec: 10, exercises: [ex('a', {}), ex('b', {})] }
  expect(setsFromBlocks([open])).toHaveLength(3)
  const t = setsFromBlocks([open, timed]).filter(s => s.blockIndex === 1)
  expect(t.map(s => `${s.exerciseId}${s.round}`)).toEqual(['a1', 'b1', 'a2', 'b2'])
  expect(t[0].seconds).toBe(20)
})
