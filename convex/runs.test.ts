import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

const run = { startedAt: 1000, distanceM: 5000, durationSec: 1650, feeling: 4, note: 'Easy' }

test('a logged run is a finished session on the shared timeline', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.runs.log, run)
  expect(await me.query(api.runs.list, {})).toMatchObject([{ _id: id, distanceM: 5000, durationSec: 1650, feeling: 4 }])
  expect(await me.query(api.sessions.inRange, { from: 0, to: 1e9 })).toMatchObject([{ _id: id, type: 'run', workoutName: 'Run 5 km' }])
})

test('history lists runs by distance', async () => {
  const { me } = await setup()
  await me.mutation(api.runs.log, { ...run, distanceM: 10500 })
  const page = await me.query(api.sessions.list, { paginationOpts: { numItems: 10, cursor: null } })
  expect(page.page[0]).toMatchObject({ type: 'run', workoutName: 'Run 10.5 km', setCount: 0 })
})

test('runs count towards the weekly habit goal', async () => {
  const { me } = await setup()
  await me.mutation(api.goals.create, { goal: { kind: 'habit', perWeek: 2 } })
  await me.mutation(api.runs.log, run)
  expect((await me.query(api.goals.progress, { weekStart: 0 }))[0].current).toBe(1)
})

test('a run needs a positive distance and time', async () => {
  const { me } = await setup()
  await expect(me.mutation(api.runs.log, { ...run, distanceM: 0 })).rejects.toThrow()
  await expect(me.mutation(api.runs.log, { ...run, durationSec: -1 })).rejects.toThrow()
})

test('remove deletes a run, and only a run', async () => {
  const { me } = await setup()
  const id = await me.mutation(api.runs.log, run)
  await me.mutation(api.runs.remove, { id })
  expect(await me.query(api.runs.list, {})).toEqual([])
  const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: 1 })
  await expect(me.mutation(api.runs.remove, { id: s })).rejects.toThrow()
})
