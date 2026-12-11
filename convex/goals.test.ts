import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { bench, setup } from './test.setup'

test('a habit goal counts finished workouts since the week start', async () => {
  const { me } = await setup()
  await me.mutation(api.goals.create, { goal: { kind: 'habit', perWeek: 3 } })
  for (const at of [500, 1500, 2500]) {
    const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: at })
    if (at !== 2500) await me.mutation(api.sessions.finish, { id: s, endedAt: at + 100 }) // 2500 still in progress
  }
  const [g] = await me.query(api.goals.progress, { weekStart: 1000 })
  expect(g).toMatchObject({ current: 1, target: 3, done: false, label: '3 workouts a week' })
})

test('a lift goal is done once a set at that weight is logged', async () => {
  const { me } = await setup()
  const e = await me.mutation(api.exercises.create, { ...bench, name: 'Deadlift' })
  await me.mutation(api.goals.create, { goal: { kind: 'lift', exerciseId: e, weight: 100 } })
  const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: 1 })
  const set = { sessionId: s, exerciseId: e, blockIndex: 0, round: 1, toFailure: false, completedAt: 2 }
  await me.mutation(api.sessions.logSet, { ...set, reps: 5, weight: 90, clientId: 'a' })
  expect((await me.query(api.goals.progress, { weekStart: 0 }))[0]).toMatchObject({ current: 90, target: 100, done: false, label: 'Deadlift 100 kg' })
  await me.mutation(api.sessions.logSet, { ...set, reps: 1, weight: 102.5, clientId: 'b' })
  expect((await me.query(api.goals.progress, { weekStart: 0 }))[0]).toMatchObject({ current: 102.5, done: true })
})

test('remove deletes a goal', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.goals.create, { goal: { kind: 'habit', perWeek: 2 } })
  await me.mutation(api.goals.remove, { id })
  expect(await me.query(api.goals.progress, { weekStart: 0 })).toEqual([])
})
