import { expect, test } from 'vitest'
import { decay, suggestTargets } from './load'

const DAY = 86_400_000
const now = 100 * DAY
const lift = { tracks: ['reps', 'weight'], pattern: 'push' }
const squat = { tracks: ['reps', 'weight'], pattern: 'squat' }

test('decay: full strength for two weeks, then 2.5% a week, never below 70%', () => {
  expect([0, 14, 28, 56, 365].map(d => decay(d * DAY))).toEqual([1, 1, 0.95, 0.85, 0.7])
})

test('weight follows the goal from the last session\'s best set (estimated 1RM), rounded down to the plate step', () => {
  const last = { at: now - DAY, weight: 80, reps: 5 } // e1rm ≈ 93.3
  expect(suggestTargets(lift, 'strength', last, now).weight).toEqual({ kind: 'value', value: 77.5 }) // 85%
  expect(suggestTargets(lift, 'hypertrophy', last, now).weight).toEqual({ kind: 'value', value: 65 }) // 72%
  expect(suggestTargets(lift, 'endurance', last, now).weight).toEqual({ kind: 'value', value: 50 }) // 55%
  expect(suggestTargets(squat, 'strength', last, now).weight).toEqual({ kind: 'value', value: 75 }) // 5 kg steps
})

test('a long gap brings the load down', () => {
  const last = { at: now - 56 * DAY, weight: 80, reps: 5 }
  expect(suggestTargets(lift, 'strength', last, now).weight).toEqual({ kind: 'value', value: 65 }) // 85% of 93.3 × 0.85
})

test('no goal repeats the last weight (after any gap); reps come from the goal', () => {
  const t = suggestTargets(lift, null, { at: now - DAY, weight: 60, reps: 8 }, now)
  expect(t).toEqual({ weight: { kind: 'value', value: 60 } })
  expect(suggestTargets(lift, 'hypertrophy', undefined, now)).toEqual({ reps: { kind: 'range', min: 6, max: 12 } })
})

test('time and distance scale with the goal: shorter for strength, longer for endurance', () => {
  const plank = { tracks: ['time'], pattern: 'core' }
  const last = { at: now - DAY, time: 60 }
  expect(suggestTargets(plank, 'strength', last, now).time).toEqual({ kind: 'value', value: 50 })
  expect(suggestTargets(plank, 'endurance', last, now).time).toEqual({ kind: 'value', value: 75 })
  const row = { tracks: ['distance'], pattern: 'carry' }
  expect(suggestTargets(row, 'hypertrophy', { at: now - DAY, distance: 2000 }, now).distance).toEqual({ kind: 'value', value: 2000 })
})

test('weight-only exercises (no reps) scale the last weight instead of a 1RM', () => {
  const carry = { tracks: ['weight', 'distance'], pattern: 'carry' }
  expect(suggestTargets(carry, null, { at: now - DAY, weight: 32, distance: 40 }, now)).toEqual({ weight: { kind: 'value', value: 32 }, distance: { kind: 'value', value: 40 } })
})
