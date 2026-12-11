import type { Block, Targets } from '../../convex/schema'

// Where you're training decides what's to hand. An exercise is usable at a place when its equipment is on the
// place's list (null = everything).
export const PLACES = {
  gym: { label: 'Gym', equipment: null },
  climbing: { label: 'Climbing gym', equipment: ['Climbing wall', 'Hangboard', 'Campus board', 'Bar', 'Bodyweight'] },
  bodyweight: { label: 'Bodyweight', equipment: ['Bodyweight'] },
} as const satisfies Record<string, { label: string; equipment: readonly string[] | null }>
export type Place = keyof typeof PLACES

export const atPlace = (place: Place, equipment: string) => {
  const list: readonly string[] | null = PLACES[place].equipment
  return list === null || list.includes(equipment)
}

const v = (value: number) => ({ kind: 'value' as const, value })
const r = (min: number, max: number) => ({ kind: 'range' as const, min, max })
type Shape = Block extends infer B ? (B extends Block ? Omit<B, 'exercises'> : never) : never // Block without its exercises
type Slot = { names: string[]; block: Shape; targets?: Targets }
const sets = (rounds: number, restAfterRoundSec: number) => ({ kind: 'standard' as const, rounds, restBetweenSec: 0, restAfterRoundSec })
const tabata = (rounds: number, workSec: number, restSec: number) => ({ kind: 'timed' as const, rounds, workSec, restSec })

/**
 * A climbing session, in the order you'd do it: warm up on the wall, the main climbing, fingers, then pulling,
 * pushing and core to balance it. Each slot takes the first exercise it finds by name; a slot with none left
 * (missing from the library, or loads an injury) is skipped. Strength = limit bouldering and max hangs;
 * Muscle = power endurance (4×4s, repeaters); Endurance = mileage on the circuit wall.
 * Targets left out are filled from the goal (src/lib/load.ts), as for any exercise.
 */
export const CLIMB_PLAN: Record<'strength' | 'hypertrophy' | 'endurance', Slot[]> = {
  strength: [
    { names: ['Easy boulders', 'Easy climbs'], block: sets(1, 120), targets: { reps: v(6) } },
    { names: ['Hard boulders'], block: sets(5, 180), targets: { reps: r(1, 3) } },
    { names: ['Max hangs'], block: sets(5, 180), targets: { time: v(10) } },
    { names: ['Campus ladders'], block: sets(4, 180), targets: { reps: r(3, 5) } },
    { names: ['Pull-ups', 'Chin-ups'], block: sets(4, 150) },
    { names: ['Push-ups', 'Dips'], block: sets(3, 90) },
    { names: ['Hanging leg raise', 'Hollow hold'], block: sets(3, 60) },
  ],
  hypertrophy: [
    { names: ['Easy climbs', 'Circuit wall'], block: sets(1, 90), targets: { time: v(300) } },
    { names: ['Moderate boulders'], block: sets(4, 240), targets: { reps: v(4) } },
    { names: ['Hangboard repeaters'], block: tabata(6, 7, 3) },
    { names: ['Pull-ups', 'Chin-ups'], block: sets(3, 90) },
    { names: ['Push-ups', 'Dips'], block: sets(3, 60) },
    { names: ['Hard boulders'], block: sets(3, 180), targets: { reps: r(1, 3) } },
    { names: ['Hanging leg raise', 'Hollow hold'], block: sets(3, 60) },
  ],
  endurance: [
    { names: ['Circuit wall', 'Easy climbs'], block: sets(3, 120), targets: { time: v(240) } },
    { names: ['Moderate boulders', 'Easy boulders'], block: sets(4, 60), targets: { reps: v(6) } },
    { names: ['Circuit wall', 'Easy climbs'], block: tabata(8, 20, 10) },
    { names: ['Push-ups'], block: sets(3, 45) },
    { names: ['Dead hang', 'Pull-ups'], block: sets(3, 60), targets: { time: v(30) } },
    { names: ['Plank', 'Hollow hold'], block: sets(3, 45) },
  ],
}
