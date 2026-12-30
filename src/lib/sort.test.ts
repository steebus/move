import { describe, expect, test } from 'vitest'
import { doneLabel, sinceLabel, sortItems, sortLabel, tapSort, usageLabel, workoutUsage } from './sort'

const DAY = 86_400_000
const now = 100 * DAY
const items = [
  { _id: 'b', name: 'Bench' },
  { _id: 'a', name: 'Arms' },
  { _id: 'r', name: 'Run' },
  { _id: 'f', name: 'Fly', favourite: true },
]
const usage: Record<string, { last?: number; times: number; e1rm?: number }> = {
  b: { last: now - 2 * DAY, times: 10, e1rm: 100 },
  a: { last: now - 9 * DAY, times: 3, e1rm: 40 },
  r: { last: now - 1 * DAY, times: 20 },
}
const order = (key: 'name' | 'recent' | 'times' | 'e1rm', reverse = false) => sortItems(items, { key, reverse }, id => usage[id], now).map(i => i.name)

describe('sortItems', () => {
  test('favourites stay on top', () => expect(order('name')[0]).toBe('Fly'))
  test('A–Z, and reversed', () => {
    expect(order('name')).toEqual(['Fly', 'Arms', 'Bench', 'Run'])
    expect(order('name', true)).toEqual(['Fly', 'Run', 'Bench', 'Arms'])
  })
  test('days since: longest first, and the most recent first reversed', () => {
    expect(order('recent')).toEqual(['Fly', 'Arms', 'Bench', 'Run'])
    expect(order('recent', true)).toEqual(['Fly', 'Run', 'Bench', 'Arms'])
  })
  test('never done counts as longest ago', () => {
    expect(sortItems(items.slice(0, 3).concat({ _id: 'x', name: 'New' }), { key: 'recent', reverse: false }, id => usage[id], now)[0].name).toBe('New')
  })
  test('times done: most first', () => expect(order('times')).toEqual(['Fly', 'Run', 'Bench', 'Arms']))
  test('1RM: highest first; none at the end either way', () => {
    expect(order('e1rm')).toEqual(['Fly', 'Bench', 'Arms', 'Run'])
    expect(order('e1rm', true)).toEqual(['Fly', 'Arms', 'Bench', 'Run'])
  })
})

test('tapping the same sort flips it; another starts fresh', () => {
  expect(tapSort({ key: 'times', reverse: false }, 'times')).toEqual({ key: 'times', reverse: true })
  expect(tapSort({ key: 'times', reverse: true }, 'name')).toEqual({ key: 'name', reverse: false })
})

test('labels', () => {
  expect(sortLabel({ key: 'recent', reverse: false })).toBe('Longest ago')
  expect(sortLabel({ key: 'name', reverse: true })).toBe('Z–A')
  expect(sinceLabel(undefined, now)).toBe('never')
  expect(sinceLabel(now - 3 * 3_600_000, now)).toBe('today')
  expect(sinceLabel(now - DAY, now)).toBe('1 day ago')
  expect(usageLabel('e1rm', { times: 1, e1rm: 102.4 }, now)).toBe('1RM ~102 kg')
  expect(usageLabel('e1rm', { times: 1 }, now)).toBeUndefined()
  expect(usageLabel('times', undefined, now)).toBe('0×')
  expect(usageLabel('name', usage.b, now)).toBeUndefined()
})

test('a workout takes its own sessions and its best exercise 1RM', () => {
  expect(workoutUsage({ last: 5, times: 2 }, ['a', 'b', 'r'], id => usage[id])).toEqual({ last: 5, times: 2, e1rm: 100 })
  expect(workoutUsage(undefined, ['r'], id => usage[id])).toEqual({ last: undefined, times: 0, e1rm: undefined })
})

test('exercise cards say when it was last done and how often', () => {
  const at = new Date(2026, 11, 12).getTime(), later = new Date(2026, 11, 29).getTime()
  expect(doneLabel(undefined, later)).toBe('Not done yet')
  expect(doneLabel({ last: at, times: 1 }, later)).toMatch(/12.* · 1 time$/)
  expect(doneLabel({ last: at, times: 5 }, later)).not.toContain('2026')
  expect(doneLabel({ last: at, times: 5 }, new Date(2027, 0, 2).getTime())).toMatch(/2026.* · 5 times$/)
})
