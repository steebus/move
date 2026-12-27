import { expect, test } from 'vitest'
import { SEED_EXERCISES } from '../../convex/seedData'
import { animationFor, ANIMATIONS, searchAnimations, STARTERS } from './animations'

test('every starter match names a real starter and a real animation', () => {
  const names = new Set(SEED_EXERCISES.map(e => e.name))
  const ids = new Set(ANIMATIONS.map(a => a.id))
  for (const [name, id] of Object.entries(STARTERS)) {
    expect(names, name).toContain(name)
    expect(ids, id).toContain(id)
  }
})

test('only the exercises with no true match go without', () => {
  expect(SEED_EXERCISES.filter(e => !animationFor(e)).map(e => e.name)).toEqual([
    'Handstand push-ups', 'Ab wheel rollout', 'Circuit wall', 'Easy climbs', 'Easy boulders', 'Moderate boulders', 'Hard boulders',
    'Hangboard repeaters', 'Max hangs', 'Campus ladders',
  ])
})

test('your own pick wins, then the starter match, then the same name in the catalogue', () => {
  expect(animationFor({ name: 'Bench press', animation: 'push-up' })?.id).toBe('push-up')
  expect(animationFor({ name: 'bench PRESS' })?.id).toBe('barbell-bench-press')
  expect(animationFor({ name: 'Arnold press' })?.id).toBe('arnold-press')
  expect(animationFor({ name: 'Underwater basket weaving' })).toBeUndefined()
})

test('search needs every word, and with none lists the closest names first', () => {
  expect(searchAnimations('incline dumbbell curl').map(a => a.id)).toContain('dumbbell-incline-curl')
  expect(searchAnimations('zzz')).toEqual([])
  expect(searchAnimations('', 'Seated calf raises')[0].name).toMatch(/Seated Calf Raise/)
})
