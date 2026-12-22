import { expect, test } from 'vitest'
import { api } from './_generated/api'
import { setup } from './test.setup'

test('plans list by date range with the workout name', async () => {
  const { me } = await setup()
  const w = await me.mutation(api.workouts.create, { name: 'Legs', notes: '', goal: null, blocks: [] })
  await me.mutation(api.plans.create, { date: '2026-12-14', time: '07:30', workoutId: w })
  await me.mutation(api.plans.create, { date: '2027-01-02', workoutId: w })
  const dec = await me.query(api.plans.inRange, { from: '2026-12-01', to: '2026-12-31' })
  expect(dec).toMatchObject([{ date: '2026-12-14', time: '07:30', workoutName: 'Legs' }])
})

test('a plan whose workout was deleted still lists', async () => {
  const { me } = await setup()
  const w = await me.mutation(api.workouts.create, { name: 'Gone', notes: '', goal: null, blocks: [] })
  await me.mutation(api.plans.create, { date: '2026-12-14', workoutId: w })
  await me.mutation(api.workouts.remove, { id: w })
  expect(await me.query(api.plans.inRange, { from: '2026-12-01', to: '2026-12-31' })).toMatchObject([{ workoutName: 'Deleted workout' }])
})

test('remove deletes a plan', async () => {
  const { me } = await setup()
  const w = await me.mutation(api.workouts.create, { name: 'A', notes: '', goal: null, blocks: [] })
  const p = await me.mutation(api.plans.create, { date: '2026-12-14', workoutId: w })
  await me.mutation(api.plans.remove, { id: p })
  expect(await me.query(api.plans.inRange, { from: '2026-12-01', to: '2026-12-31' })).toEqual([])
})

test('sessions in a time range, finished only, with names', async () => {
  const { me } = await setup()
  const w = await me.mutation(api.workouts.create, { name: 'Push', notes: '', goal: null, blocks: [] })
  const s = await me.mutation(api.sessions.start, { workoutId: w, blocks: [], startedAt: 1000 })
  await me.mutation(api.sessions.finish, { id: s, endedAt: 2000 })
  await me.mutation(api.sessions.start, { blocks: [], startedAt: 1500 }) // still in progress
  expect(await me.query(api.sessions.inRange, { from: 0, to: 5000 })).toMatchObject([{ _id: s, workoutName: 'Push', workoutId: w }])
})

test('a climbing session can be planned without a workout, and a plan needs exactly one of the two', async () => {
  const { me } = await setup()
  await me.mutation(api.plans.create, { date: '2026-12-14', type: 'climb' })
  expect((await me.query(api.plans.inRange, { from: '2026-12-14', to: '2026-12-14' }))[0].workoutName).toBe('Climbing session')
  await expect(me.mutation(api.plans.create, { date: '2026-12-14' })).rejects.toThrow('plan a workout or a climbing session')
})

test('a workout made while planning is planned but not saved, until it is kept', async () => {
  const { me } = await setup()
  const workout = { name: 'Just today', notes: '', goal: null, blocks: [], kind: 'workout' as const, oneOff: true }
  await me.mutation(api.plans.createWithWorkout, { date: '2026-12-14', time: '07:30', workout })
  const plans = () => me.query(api.plans.inRange, { from: '2026-12-14', to: '2026-12-14' })
  const [p] = await plans()
  expect(p).toMatchObject({ time: '07:30', workoutName: 'Just today', editable: true, oneOff: true })
  expect(await me.query(api.workouts.list, {})).toEqual([])
  // Editing it doesn't save it to the library by accident.
  await me.mutation(api.workouts.update, { id: p.workoutId!, name: 'Edited', notes: '', goal: null, blocks: [] })
  expect(await me.query(api.workouts.list, {})).toEqual([])
  await me.mutation(api.workouts.keep, { id: p.workoutId! })
  expect((await me.query(api.workouts.list, {})).map(w => w.name)).toEqual(['Edited'])
  expect((await plans())[0]).toMatchObject({ workoutName: 'Edited', oneOff: false })
})

test('a workout made while planning can be saved straight away', async () => {
  const { me } = await setup()
  await me.mutation(api.plans.createWithWorkout, { date: '2026-12-14', workout: { name: 'Keeper', notes: '', goal: null, blocks: [], oneOff: false } })
  expect((await me.query(api.workouts.list, {})).map(w => w.name)).toEqual(['Keeper'])
})
