import { expect, test } from 'vitest'
import { reminders } from './reminders'

const now = new Date(2026, 11, 14, 9, 0).getTime() // Monday 09:00
const plan = (date: string, time?: string, done = false) => ({ _id: date + (time ?? ''), date, time, workoutName: 'Legs', done })

test('planned workouts remind at their time, or 08:00 if none, and only in the future', () => {
  const r = reminders([plan('2026-12-14', '18:30'), plan('2026-12-15'), plan('2026-12-14', '07:00')], [], now)
  expect(r.map(x => [x.title, new Date(x.at).getHours(), new Date(x.at).getMinutes()])).toEqual([['Legs today', 18, 30], ['Legs today', 8, 0]])
})

test('a done plan gets no reminder', () => expect(reminders([plan('2026-12-15', undefined, true)], [], now)).toEqual([]))

test('a habit goal that is behind nudges at 18:00 tomorrow, while the week lasts', () => {
  const behind = [{ kind: 'habit', current: 1, target: 3, done: false }]
  const r = reminders([], behind, now)
  expect(r).toMatchObject([{ title: '2 more workouts this week' }])
  expect(new Date(r[0].at).getDate()).toBe(15)
  const sunday = new Date(2026, 11, 20, 9, 0).getTime()
  expect(reminders([], behind, sunday)).toEqual([]) // tomorrow is next week
  expect(reminders([], [{ ...behind[0], done: true }], now)).toEqual([])
})
