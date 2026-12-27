import { expect, test } from 'vitest'
import { fingersLabel, placeLabel, sideOf, soreFrom } from './injuries'

const ex = (equipment: string, primaryMuscles: string[], secondaryMuscles: string[] = []) => ({ equipment, primaryMuscles, secondaryMuscles })
const finger = (severity: number, over = {}) => ({ muscle: 'hands', side: 'left', severity, fingers: ['left-ring'], ...over })

test('fingers in words, per hand', () => {
  expect(fingersLabel(['left-ring'])).toBe('Left ring finger')
  expect(fingersLabel(['right-thumb', 'left-ring', 'left-middle'])).toBe('Left middle & ring fingers, right thumb')
  expect(placeLabel(finger(1))).toBe('Left ring finger')
  expect(placeLabel({ muscle: 'hands', side: 'right', severity: 1 })).toBe('Hands & wrists (right)')
})

test('the side follows the fingers', () => {
  expect(sideOf(['left-ring'], 'both')).toBe('left')
  expect(sideOf(['left-ring', 'right-ring'], 'left')).toBe('both')
  expect(sideOf([], 'right')).toBe('right')
})

test('a finger niggle rules out the boards only; worse rules out climbing and grip work', () => {
  const hang = ex('Hangboard', ['forearm']), wall = ex('Climbing wall', ['forearm']), row = ex('Barbell', ['upper-back'], ['biceps'])
  expect(soreFrom(hang, [finger(1)])).toEqual(['Left ring finger'])
  expect(soreFrom(wall, [finger(1)])).toEqual([])
  expect(soreFrom(wall, [finger(2)])).toEqual(['Left ring finger'])
  expect(soreFrom(row, [finger(3)])).toEqual([])
})

test('muscle injuries still match, healed ones and sickness never do', () => {
  const row = ex('Barbell', ['upper-back'], ['biceps'])
  expect(soreFrom(row, [{ muscle: 'biceps', side: 'left', severity: 1 }])).toEqual(['Biceps'])
  expect(soreFrom(row, [{ muscle: 'biceps', side: 'left', severity: 1, resolvedOn: '2026-12-01' }])).toEqual([])
  expect(soreFrom(row, [{ kind: 'sickness', muscle: '', side: 'both', severity: 2 }])).toEqual([])
})
