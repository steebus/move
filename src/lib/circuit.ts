import type { Block } from '../../convex/schema'
import type { Position } from './coach'

type Logged = { exerciseId: string; blockIndex: number; round: number; reps?: number; weight?: number; seconds?: number; distance?: number; toFailure: boolean }

/** A set as it's pencilled into a grid cell: "10 × 12.5", "15", "45 s", "400 m", with F for to failure. */
export function shortSet(s: Omit<Logged, 'exerciseId' | 'blockIndex' | 'round'>): string {
  const main =
    s.reps !== undefined && s.weight !== undefined ? `${s.reps} × ${s.weight}`
    : s.reps !== undefined ? `${s.reps}`
    : s.seconds !== undefined ? `${s.seconds} s`
    : s.distance !== undefined ? `${s.distance} m`
    : s.weight !== undefined ? `${s.weight} kg`
    : '✓'
  return s.toFailure ? `${main} F` : main
}

export type Grid = { rows: { exerciseId: string; cells: (string | null)[] }[]; rounds: number; open: boolean; current: { row: number; round: number } | null }

/** The circuit as a logbook grid: one row per exercise, one column per round, filled from the sets logged so far. */
export function circuitGrid(block: Block, blockIndex: number, sets: Logged[], at: Position | null): Grid {
  const mine = sets.filter(s => s.blockIndex === blockIndex)
  const reached = Math.max(at?.blockIndex === blockIndex ? at.round : 1, ...mine.map(s => s.round))
  const open = block.kind === 'standard' && block.rounds === null
  const rounds = open ? reached + 1 : block.rounds ?? reached
  const rows = block.exercises.map(e => ({
    exerciseId: e.exerciseId,
    cells: Array.from({ length: rounds }, (_, i) => {
      const s = mine.findLast(x => x.exerciseId === e.exerciseId && x.round === i + 1)
      return s ? shortSet(s) : null
    }),
  }))
  const current = at && at.blockIndex === blockIndex ? { row: at.exerciseIndex, round: at.round } : null
  return { rows, rounds, open, current }
}
