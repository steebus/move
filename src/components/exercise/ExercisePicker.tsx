import { useQuery } from 'convex/react'
import { useMemo, useState } from 'react'
import Animated, { FadeIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { FilterBar } from '@/components/exercise/FilterBar'
import { Row } from '@/components/ui/Row'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { type ExerciseFilter, filterExercises } from '@/lib/filter'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { theme } from '@/theme'

export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: Id<'exercises'>) => void }) {
  const exercises = useQuery(api.exercises.list, open ? {} : 'skip')
  const injuries = useQuery(api.injuries.list, open ? {} : 'skip')
  const [filter, setFilter] = useState<ExerciseFilter>({})
  const equipment = useMemo(() => [...new Set((exercises ?? []).map(e => e.equipment).filter(Boolean))], [exercises])
  const hurt = new Set((injuries ?? []).filter(i => !i.resolvedOn).map(i => i.muscle))
  const shown = filterExercises(exercises ?? [], filter)
  return (
    <Sheet open={open} onClose={onClose} title="Add exercise">
      <FilterBar value={filter} onChange={setFilter} equipment={equipment} autoFocus />
      {shown.map((e, i) => {
        const sore = [...e.primaryMuscles, ...e.secondaryMuscles].filter(m => hurt.has(m))
        return (
          <Animated.View key={e._id} entering={FadeIn.delay(Math.min(i, 12) * 20)}>
            <Row onPress={() => { onPick(e._id); setFilter({}); onClose() }} style={{ paddingVertical: theme.space.sm, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, paddingHorizontal: theme.space.xs }}>
              <Text style={{ fontSize: 18, fontWeight: '600' }}>{e.name}</Text>
              <Text style={{ color: theme.color.muted, fontSize: 15 }}>{e.primaryMuscles.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')} · {e.equipment}</Text>
              {sore.length > 0 && <Text style={{ fontSize: 14, color: theme.color.red }}>Injured: {sore.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')}</Text>}
            </Row>
          </Animated.View>
        )
      })}
    </Sheet>
  )
}
