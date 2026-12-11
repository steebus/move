import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { bench, setup } from './test.setup'

test('body measurements: one per kind per day (the latest wins), listed oldest first', async () => {
  const { me } = await setup()
  await me.mutation(api.body.record, { kind: 'weight', date: '2026-12-02', value: 81 })
  await me.mutation(api.body.record, { kind: 'weight', date: '2026-12-01', value: 82 })
  await me.mutation(api.body.record, { kind: 'weight', date: '2026-12-02', value: 80.5 })
  await me.mutation(api.body.record, { kind: 'waist', date: '2026-12-02', value: 86 })
  expect((await me.query(api.body.list, { kind: 'weight' })).map(m => [m.date, m.value])).toEqual([['2026-12-01', 82], ['2026-12-02', 80.5]])
})

test('an unknown kind or a non-positive value is refused; remove deletes', async () => {
  const { me } = await setup()
  await expect(me.mutation(api.body.record, { kind: 'mood', date: '2026-12-01', value: 3 })).rejects.toThrow()
  await expect(me.mutation(api.body.record, { kind: 'weight', date: '2026-12-01', value: 0 })).rejects.toThrow()
  const id = await me.mutation(api.body.record, { kind: 'weight', date: '2026-12-01', value: 80 })
  await me.mutation(api.body.remove, { id })
  expect(await me.query(api.body.list, { kind: 'weight' })).toEqual([])
})

test('weekly trends bucket workouts, volume, reps, run distance and climbing tops by the given week starts', async () => {
  const { me } = await setup()
  const e = await me.mutation(api.exercises.create, bench)
  const s = await me.mutation(api.sessions.start, { blocks: [], startedAt: 150 })
  const set = { sessionId: s, exerciseId: e, blockIndex: 0, round: 1, toFailure: false }
  await me.mutation(api.sessions.logSet, { ...set, reps: 10, weight: 50, completedAt: 160, clientId: 'a' })
  await me.mutation(api.sessions.logSet, { ...set, reps: 8, weight: 60, completedAt: 170, clientId: 'b' })
  await me.mutation(api.sessions.finish, { id: s, endedAt: 180 })
  await me.mutation(api.runs.log, { startedAt: 250, distanceM: 5000, durationSec: 1 })
  const c = await me.mutation(api.climbs.start, { startedAt: 260 })
  await me.mutation(api.climbs.addTop, { id: c, colour: 'green', first: true })
  await me.mutation(api.climbs.finish, { id: c, endedAt: 270 })
  expect(await me.query(api.body.weekly, { weekStarts: [100, 200], end: 300 })).toEqual([
    { weekStart: 100, workouts: 1, volume: 980, reps: 18, runKm: 0, tops: 0 },
    { weekStart: 200, workouts: 2, volume: 0, reps: 0, runKm: 5, tops: 1 },
  ])
})
