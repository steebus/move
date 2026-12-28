import { describe, expect, test } from 'vitest'
import type { Block, Targets } from '../../convex/schema'
import { allGear, canDo, equipmentFor, gearFor, platesPerSide } from './equipment'
import type { LoggedSet } from './rules'

const RW = ['reps', 'weight'] as ('reps' | 'weight')[]
const ex = (name: string, equipment: string, over = {}) => ({ name, equipment, tracks: RW, pattern: 'push' as const, ...over })
const lib: Record<string, ReturnType<typeof ex>> = {
  bench: ex('Bench press', 'Barbell'), row: ex('Barbell row', 'Barbell'), skull: ex('Skull crushers', 'EZ bar'), press: ex('Incline dumbbell press', 'Dumbbells'),
  curl: ex('Bicep curl', 'Dumbbells'), one: ex('Dumbbell row', 'Dumbbell'), dips: ex('Dips', 'Bodyweight'), push: ex('Push-ups', 'Bodyweight', { tracks: ['reps'] }),
  twist: ex('Russian twist', 'Plate'), mine: ex('Mine', 'cable, step'),
}
const block = (...ids: string[]): Block => ({ kind: 'standard', rounds: 3, restBetweenSec: 0, restAfterRoundSec: 60, exercises: ids.map(id => ({ exerciseId: id as never, targets: {} })) })
const at = (weight: number, reps = 8): LoggedSet[] => [{ reps, weight, toFailure: false, completedAt: 1, sessionId: 's' }]
const kit = (blocks: Block[], last: Record<string, LoggedSet[]> = {}, planned = false) =>
  Object.fromEntries(equipmentFor(blocks, id => lib[id], last, planned).map(k => [k.name, k.lines]))

test('plates for a side', () => {
  expect(platesPerSide(92.5, 20)).toEqual([25, 10, 1.25])
  expect(platesPerSide(20, 20)).toEqual([])
  expect(platesPerSide(15, 20)).toBeNull()
  expect(platesPerSide(61, 20)).toBeNull()
})

describe('equipmentFor', () => {
  test('a bar: the load, the plates a side, all the plates, and what else to set up', () => {
    expect(kit([block('bench')], { bench: at(60) })).toEqual({
      Rack: [{ uses: ['Bench press'] }], 'Flat bench': [{ uses: ['Bench press'] }],
      Barbell: [{ load: '60 kg', detail: '20 each side', uses: ['Bench press'] }],
      Plates: [{ load: '2 × 20 kg', uses: ['For the bar'] }],
    })
  })
  test('one after another shares the bar and plates; a superset needs both loaded', () => {
    const last = { bench: at(60), row: at(100) }
    // 20 a side, then 25 + 15 a side: never on the bar together. Supersetted, they are.
    expect(kit([block('bench'), block('row')], last).Barbell).toHaveLength(2)
    expect(kit([block('bench'), block('row')], { bench: at(60), row: at(70) }).Plates[0].load).toBe('2 × 25 kg, 2 × 20 kg')
    expect(kit([block('bench', 'row')], { bench: at(60), row: at(100) }).Plates[0].load).toBe('2 × 25 kg, 2 × 20 kg, 2 × 15 kg')
    const both = kit([block('bench', 'row')], last)
    expect(both['Barbell × 2']).toHaveLength(2)
    expect(kit([block('bench', 'row')], { bench: at(60), row: at(60) }).Barbell).toEqual([{ load: '60 kg', detail: '20 each side', uses: ['Bench press', 'Barbell row'] }])
  })
  test('dumbbells: grouped by weight, a pair covers a single', () => {
    const k = kit([block('press'), block('curl'), block('one')], { press: at(20), curl: at(12), one: at(20) })
    expect(k.Dumbbells.map(l => [l.load, l.uses])).toEqual([['2 × 20 kg', ['Incline dumbbell press', 'Dumbbell row']], ['2 × 12 kg', ['Bicep curl']]])
    expect(kit([block('one')], { one: at(20) }).Dumbbells[0].load).toBe('1 × 20 kg')
  })
  test('the weight is the one the coach suggests: up a step once every set hit the top, the plan in a program', () => {
    const b = block('press')
    b.exercises[0].targets = { reps: { kind: 'range', min: 6, max: 12 }, weight: { kind: 'value', value: 15 } } satisfies Targets
    expect(kit([b], { press: at(20, 12) }).Dumbbells[0].load).toBe('2 × 22.5 kg')
    expect(kit([b], { press: at(20, 12) }, true).Dumbbells[0].load).toBe('2 × 15 kg')
    expect(kit([b]).Dumbbells[0].load).toBe('2 × 15 kg')
  })
  test('never done: pick a weight', () => expect(kit([block('curl')]).Dumbbells[0].load).toBe('Pick a weight'))
  test('bodyweight needs nothing, unless weight is added; loose plates and your own equipment are listed', () => {
    expect(kit([block('push')])).toEqual({})
    expect(kit([block('dips')], { dips: at(10) })).toMatchObject({ 'Dip bars': [{}], 'Added weight': [{ load: '10 kg' }] })
    expect(kit([block('twist')], { twist: at(10) }).Plates[0].load).toBe('1 × 10 kg')
    expect(kit([block('mine')], { mine: at(30) })).toEqual({ Cable: [{ load: '30 kg', uses: ['Mine'] }], Step: [{ uses: ['Mine'] }] })
  })
})

describe('what you have', () => {
  test('an exercise needs its own equipment and what goes with it, under one spelling', () => {
    expect(gearFor(lib.bench)).toEqual(['Rack', 'Flat bench', 'Barbell'])
    expect(gearFor(lib.one)).toEqual(['Flat bench', 'Dumbbells'])
    expect(gearFor(lib.push)).toEqual([])
    expect(gearFor({ name: 'Step-over', equipment: 'Bench' })).toEqual(['Flat bench'])
    expect(gearFor(lib.mine)).toEqual(['Cable', 'Step'])
  })
  test('all of it has to be there; an incline bench does for a flat one', () => {
    expect(canDo(lib.one, ['Dumbbells'])).toBe(false)
    expect(canDo(lib.one, ['Dumbbells', 'Incline bench'])).toBe(true)
    expect(canDo(lib.press, ['Dumbbells', 'Flat bench'])).toBe(false)
    expect(canDo(lib.push, [])).toBe(true)
  })
  test('the list to tick, each thing once', () => expect(allGear([lib.mine, lib.curl, lib.one, lib.bench, lib.push])).toEqual(['Rack', 'Flat bench', 'Barbell', 'Dumbbells', 'Cable', 'Step']))
})
