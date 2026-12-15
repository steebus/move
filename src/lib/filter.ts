import { type ActivityKind, offers } from './activity'
import { MUSCLE_LABELS, type Muscle } from './muscles'

type Ex = { name: string; equipment: string; primaryMuscles: string[]; secondaryMuscles: string[]; favourite?: boolean; activity?: 'workout' | 'run' | 'climb' }
export type ExerciseFilter = { q?: string; muscle?: string; equipment?: string; favourites?: boolean; kind?: ActivityKind }

/**
 * Search text (name or muscle), one muscle (primary hits listed before secondary), one piece of equipment,
 * favourites only, and what an activity kind offers. Favourites come first.
 */
export function filterExercises<T extends Ex>(list: T[], { q = '', muscle, equipment, favourites, kind }: ExerciseFilter): T[] {
  const needle = q.trim().toLowerCase()
  const label = (m: string) => (MUSCLE_LABELS[m as Muscle] ?? m).toLowerCase()
  const hits = list.filter(e =>
    (!equipment || e.equipment === equipment)
    && (!favourites || e.favourite)
    && (!kind || offers(kind, e))
    && (!muscle || e.primaryMuscles.includes(muscle) || e.secondaryMuscles.includes(muscle))
    && (!needle || e.name.toLowerCase().includes(needle) || e.primaryMuscles.some(m => label(m).includes(needle) || m.includes(needle))))
  const ordered = muscle ? [...hits.filter(e => e.primaryMuscles.includes(muscle)), ...hits.filter(e => !e.primaryMuscles.includes(muscle))] : hits
  return [...ordered.filter(e => e.favourite), ...ordered.filter(e => !e.favourite)]
}
