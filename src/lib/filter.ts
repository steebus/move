import { MUSCLE_LABELS, type Muscle } from './muscles'

type Ex = { name: string; equipment: string; primaryMuscles: string[]; secondaryMuscles: string[] }
export type ExerciseFilter = { q?: string; muscle?: string; equipment?: string }

/** Search text (name or muscle), one muscle (primary hits listed before secondary) and one piece of equipment. */
export function filterExercises<T extends Ex>(list: T[], { q = '', muscle, equipment }: ExerciseFilter): T[] {
  const needle = q.trim().toLowerCase()
  const label = (m: string) => (MUSCLE_LABELS[m as Muscle] ?? m).toLowerCase()
  const hits = list.filter(e =>
    (!equipment || e.equipment === equipment)
    && (!muscle || e.primaryMuscles.includes(muscle) || e.secondaryMuscles.includes(muscle))
    && (!needle || e.name.toLowerCase().includes(needle) || e.primaryMuscles.some(m => label(m).includes(needle) || m.includes(needle))))
  return muscle ? [...hits.filter(e => e.primaryMuscles.includes(muscle)), ...hits.filter(e => !e.primaryMuscles.includes(muscle))] : hits
}
