import { ListBar } from '@/components/ui/ListBar'
import { ACTIVITY, type ActivityKind } from '@/lib/activity'
import type { ExerciseFilter } from '@/lib/filter'
import { MUSCLE_LABELS, MUSCLES } from '@/lib/muscles'
import type { Sort } from '@/lib/sort'

const KINDS: ActivityKind[] = ['workout', 'run', 'climb']

/** Search, favourites, and filters for activity (unless the caller fixes it), muscle and equipment; sorting if asked for. */
export function FilterBar({ value, onChange, equipment, autoFocus, kinds = true, sort }: {
  value: ExerciseFilter; onChange: (f: ExerciseFilter) => void; equipment: string[]; autoFocus?: boolean; kinds?: boolean
  sort?: { value: Sort; onChange: (s: Sort) => void }
}) {
  return (
    <ListBar
      search={{ value: value.q ?? '', onChange: q => onChange({ ...value, q }), placeholder: 'Name or muscle', label: 'Search exercises', autoFocus }}
      favourites={{ on: !!value.favourites, onChange: on => onChange({ ...value, favourites: on || undefined }) }}
      filters={[
        ...(kinds ? [{ label: 'Activity', value: value.kind, options: KINDS.map(k => [k, ACTIVITY[k].label] as const), onChange: (v?: string) => onChange({ ...value, kind: v as ActivityKind | undefined }) }] : []),
        { label: 'Muscle', value: value.muscle, options: MUSCLES.map(m => [m, MUSCLE_LABELS[m]] as const), onChange: muscle => onChange({ ...value, muscle }) },
        { label: 'Equipment', value: value.equipment, options: [...equipment].sort().map(e => [e, e] as const), onChange: e => onChange({ ...value, equipment: e }) },
      ]}
      sort={sort}
    />
  )
}
