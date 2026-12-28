import type { Block } from '../../convex/schema'
import type { Position } from './coach'

export type Logged = { clientId: string; exerciseId: string; blockIndex: number; round: number; completedAt: number; reps?: number; weight?: number; seconds?: number; distance?: number; toFailure: boolean }

/** A set as it's pencilled into a grid cell: "10 × 12.5", "15", "45 s", "400 m", with F for to failure. */
export function shortSet(s: Pick<Logged, 'reps' | 'weight' | 'seconds' | 'distance' | 'toFailure'>): string {
  const main =
    s.reps !== undefined && s.weight !== undefined ? `${s.reps} × ${s.weight}`
    : s.reps !== undefined ? `${s.reps}`
    : s.seconds !== undefined ? `${s.seconds} s`
    : s.distance !== undefined ? `${s.distance} m`
    : s.weight !== undefined ? `${s.weight} kg`
    : '✓'
  return s.toFailure ? `${main} F` : main
}

/** A round of a row: the set logged in it, null = nothing yet, undefined = the exercise has no such round. */
export type Cell<S> = S | null | undefined
export type Row<S> = { key: string; exerciseId: string; label: string; startsBlock: boolean; openRound: number | null; cells: Cell<S>[] }
export type Grid<S> = { rows: Row<S>[]; rounds: number; current: { row: number; round: number } | null }

/**
 * The whole workout as a logbook grid: a row per exercise, block after block, and a column per round, filled from
 * the sets logged so far. An open block shows one more round than it has reached. In a timed block the exercises
 * take turns, so each has only its own rounds. Rows are lettered (A1, A2, B) when there's more than one block.
 */
export function workoutGrid<S extends Logged>(blocks: Block[], sets: S[], at: Position | null): Grid<S> {
  const used = blocks.map((b, i) => [b, i] as const).filter(([b]) => b.exercises.length)
  const rows = used.flatMap(([b, bi], k) => {
    const mine = sets.filter(s => s.blockIndex === bi)
    const reached = Math.max(at?.blockIndex === bi ? at.round : 1, ...mine.map(s => s.round))
    const rounds = Math.max(b.rounds ?? reached + 1, ...mine.map(s => s.round))
    const letter = String.fromCharCode(65 + k)
    return b.exercises.map((e, ei): Row<S> => ({
      key: `${bi}-${ei}`, exerciseId: e.exerciseId, startsBlock: ei === 0,
      label: used.length < 2 ? '' : b.exercises.length > 1 ? `${letter}${ei + 1}` : letter,
      openRound: b.rounds === null ? rounds : null,
      cells: Array.from({ length: rounds }, (_, r) => {
        if (b.kind === 'timed' && r % b.exercises.length !== ei) return undefined
        return mine.findLast(s => s.exerciseId === e.exerciseId && s.round === r + 1) ?? null
      }),
    }))
  })
  const row = at ? rows.findIndex(r => r.key === `${at.blockIndex}-${at.exerciseIndex}`) : -1
  return { rows, rounds: Math.max(0, ...rows.map(r => r.cells.length)), current: at && row >= 0 ? { row, round: at.round } : null }
}
