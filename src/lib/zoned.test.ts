import { expect, test } from 'vitest'
import { addDays, fromZoned, isDay, mondayOf, toZoned, zonedDay } from './zoned'

const at = Date.UTC(2026, 11, 30, 20, 30)

test('shows a moment in the zone, with its offset', () => {
  expect(toZoned(at, 'Australia/Sydney')).toBe('2026-12-31T07:30+11:00')
  expect(toZoned(at, 'America/St_Johns')).toBe('2026-12-30T17:00-03:30')
  expect(toZoned(at, 'UTC')).toBe('2026-12-30T20:30+00:00')
  expect(zonedDay(at, 'Australia/Sydney')).toBe('2026-12-31')
  expect(() => toZoned(at, 'Mars/Base')).toThrow()
})

test('reads local times, and leaves an explicit offset alone', () => {
  expect(fromZoned('2026-12-31T07:30', 'Australia/Sydney')).toBe(at)
  expect(fromZoned('2026-12-30T20:30Z', 'Australia/Sydney')).toBe(at)
  expect(fromZoned('2026-12-31T07:30+11:00', 'UTC')).toBe(at)
  expect(toZoned(fromZoned('2026-12-31', 'Australia/Sydney'), 'Australia/Sydney')).toBe('2026-12-31T00:00+11:00')
})

test('gets the hours around a clock change right', () => {
  // London goes forward at 01:00 UTC on 29 March 2026.
  for (const s of ['2026-03-29T00:30', '2026-03-29T02:30', '2026-10-25T03:00']) expect(toZoned(fromZoned(s, 'Europe/London'), 'Europe/London').slice(0, 16)).toBe(s)
})

test('refuses what is not a date', () => {
  for (const s of ['yesterday', '2026-13-01', '2026-02-30', '18:00']) expect(() => fromZoned(s, 'UTC')).toThrow('not a date')
  expect(isDay('2026-02-28')).toBe(true)
  expect(isDay('2026-02-30')).toBe(false)
})

test('counts days and finds Monday', () => {
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(mondayOf('2026-12-31')).toBe('2026-12-28')
  expect(mondayOf('2026-12-27')).toBe('2026-12-21')
  expect(mondayOf('2026-12-28')).toBe('2026-12-28')
})
