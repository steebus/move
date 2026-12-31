import { v } from 'convex/values'
import { expect, test } from 'vitest'
import { jsonSchema, problem } from './lib/args'
import { block, goal } from './schema'

test('JSON Schema from a validator', () => {
  expect(jsonSchema(v.object({ a: v.string(), b: v.optional(v.array(v.number())), c: v.union(v.literal('x'), v.literal('y')), goal }))).toEqual({
    type: 'object', additionalProperties: false, required: ['a', 'c', 'goal'],
    properties: {
      a: { type: 'string' }, b: { type: 'array', items: { type: 'number' } }, c: { type: 'string', enum: ['x', 'y'] },
      goal: { anyOf: [{ type: 'string', const: 'strength' }, { type: 'string', const: 'hypertrophy' }, { type: 'string', const: 'endurance' }, { type: 'null' }] },
    },
  })
})

test('names what is wrong and where', () => {
  const ok = { kind: 'standard', exercises: [{ exerciseId: 'e', targets: { reps: { kind: 'range', min: 6, max: 8 } } }], rounds: null, restBetweenSec: 0, restAfterRoundSec: 90 }
  expect(problem(block, ok)).toBeNull()
  expect(problem(block, { ...ok, rounds: '3' }, 'block')).toBe('block.rounds should be one of number, null, not "3"')
  expect(problem(block, { ...ok, exercises: [{ exerciseId: 'e', targets: { reps: { kind: 'range', min: 6 } } }] }, 'block')).toBe('block.exercises[0].targets.reps.max is missing')
  expect(problem(block, { ...ok, kind: 'emom' }, 'block')).toMatch('block should be one of {kind: "standard", …}, {kind: "timed", …}')
  expect(problem(v.object({ a: v.string() }), { a: 'x', b: 1 })).toBe('arguments has no "b"; it takes a')
  expect(problem(v.object({ a: v.string() }), {})).toBe('arguments.a is missing')
})
