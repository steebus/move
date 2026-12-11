import { expect, test } from 'vitest'
import { api } from './_generated/api'
import type { Block } from './schema'
import { bench, setup } from './test.setup'

test('blocks round-trip through create and update', async () => {
  const { me } = await setup()
  const e = await me.mutation(api.exercises.create, bench)
  const blocks: Block[] = [
    { kind: 'standard', rounds: null, restBetweenSec: 30, restAfterRoundSec: 90, exercises: [
      { exerciseId: e, targets: { reps: { kind: 'range', min: 8, max: 12 }, weight: { kind: 'value', value: 60 } } },
      { exerciseId: e, targets: { reps: { kind: 'failure' } } },
    ] },
    { kind: 'timed', rounds: 8, workSec: 20, restSec: 10, exercises: [{ exerciseId: e, targets: {} }] },
  ]
  const id = await me.mutation(api.workouts.create, { name: 'Circuit', notes: '', goal: 'hypertrophy', blocks: [] })
  await me.mutation(api.workouts.update, { id, name: 'Circuit', notes: 'x', goal: 'hypertrophy', blocks })
  expect(await me.query(api.workouts.get, { id })).toMatchObject({ name: 'Circuit', notes: 'x', blocks })
})

test('removing a workout leaves sessions that used it', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.workouts.create, { name: 'A', notes: '', goal: null, blocks: [] })
  const s = await me.mutation(api.sessions.start, { workoutId: id, blocks: [], startedAt: 1 })
  await me.mutation(api.workouts.remove, { id })
  expect(await me.query(api.workouts.get, { id })).toBeNull()
  expect((await me.query(api.sessions.get, { id: s }))?.session.workoutId).toBe(id)
})

test('duplicate copies blocks under a new name', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.workouts.create, { name: 'A', notes: '', goal: 'strength', blocks: [] })
  const copy = await me.mutation(api.workouts.duplicate, { id })
  expect(await me.query(api.workouts.get, { id: copy })).toMatchObject({ name: 'A (copy)', goal: 'strength' })
})
