import { expect, test } from 'vitest'
import { SEED_EXERCISES } from '../../convex/seedData'
import { guessFrom } from './alike'
import { KIN } from './rules.constants'

const DAY = 86_400_000
const now = 1000 * DAY
const lib = SEED_EXERCISES.map(e => ({ ...e, _id: e.name }))
const ex = (name: string) => lib.find(e => e.name === name)!
const did = (weight: number, reps: number, daysAgo = 2) => ({ at: now - daysAgo * DAY, weight, reps })

test('every lift in the table is a starter exercise with reps and weight', () => {
  for (const name of Object.keys(KIN)) expect(lib.find(e => e.name.toLowerCase() === name)?.tracks, name).toEqual(['reps', 'weight'])
})

test('a barbell curl from a dumbbell curl: high confidence, and heavier than one dumbbell', () => {
  const g = guessFrom(ex('Barbell curl'), lib, { 'Bicep curl': did(15, 6) }, now)!
  expect(g).toMatchObject({ label: 'High', trust: 0.9, from: ['Bicep curl'], weight: 35 }) // 15 / 0.42 = 35.7
  expect(g.e1rm).toBeCloseTo(18 / 0.42, 5)
})

test('looser matches, machines and time off are trusted less', () => {
  const trust = (to: string, from: string, days = 2) => guessFrom(ex(to), lib, { [from]: did(60, 6, days) }, now)!.trust
  expect(trust('Overhead press', 'Bench press')).toBeLessThan(trust('Dumbbell bench press', 'Bench press'))
  expect(trust('Leg press', 'Back squat')).toBeLessThan(trust('Goblet squat', 'Back squat'))
  expect(trust('Front squat', 'Back squat', 56)).toBeLessThan(trust('Front squat', 'Back squat'))
})

test('the closest match counts most, and disagreement lowers the score', () => {
  const g = guessFrom(ex('Bench press'), lib, { 'Dumbbell bench press': did(40, 1), 'Overhead press': did(31, 1) }, now)! // 100 and 50
  expect(g.from).toEqual(['Dumbbell bench press', 'Overhead press'])
  expect(g.e1rm).toBeGreaterThan(80)
  expect(g.trust).toBeCloseTo(0.72)
})

test('your own exercise goes by muscles, movement and what you hold', () => {
  const mine = { ...ex('Barbell curl'), _id: 'mine', name: 'Preacher curl' }
  expect(guessFrom(mine, lib, { 'Barbell curl': did(40, 1) }, now)).toMatchObject({ e1rm: 40, label: 'Medium' })
  expect(guessFrom({ ...mine, equipment: 'Machine' }, lib, { 'Barbell curl': did(40, 1) }, now)).toBeUndefined()
})

test('no guess from nothing, from unlike lifts, or for bodyweight', () => {
  expect(guessFrom(ex('Barbell curl'), lib, {}, now)).toBeUndefined()
  expect(guessFrom(ex('Barbell curl'), lib, { 'Back squat': did(100, 5) }, now)).toBeUndefined()
  expect(guessFrom(ex('Pull-ups'), lib, { 'Lat pulldown': did(60, 5) }, now)).toBeUndefined()
})
