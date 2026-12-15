import { useMutation, useQuery } from 'convex/react'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { FilterBar } from '@/components/exercise/FilterBar'
import { Row } from '@/components/ui/Row'
import { Sheet } from '@/components/ui/Sheet'
import { Star } from '@/components/ui/Star'
import { Text } from '@/components/ui/Text'
import { ACTIVITY, type ActivityKind } from '@/lib/activity'
import { type ExerciseFilter, filterExercises } from '@/lib/filter'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { enter } from '@/motion'
import { theme } from '@/theme'

/** Add an exercise, offered only from what the activity's kind allows (mixed: everything). Favourites first. */
export function ExercisePicker({ open, onClose, onPick, kind = 'mixed' }: { open: boolean; onClose: () => void; onPick: (id: Id<'exercises'>) => void; kind?: ActivityKind }) {
  const exercises = useQuery(api.exercises.list, open ? {} : 'skip')
  const injuries = useQuery(api.injuries.list, open ? {} : 'skip')
  const favourite = useMutation(api.exercises.setFavourite)
  const [filter, setFilter] = useState<ExerciseFilter>({})
  const allowed = useMemo(() => filterExercises(exercises ?? [], { kind }), [exercises, kind])
  const equipment = useMemo(() => [...new Set(allowed.map(e => e.equipment).filter(Boolean))], [allowed])
  const hurt = new Set((injuries ?? []).filter(i => !i.resolvedOn).map(i => i.muscle))
  const shown = filterExercises(allowed, { ...filter, kind: kind === 'mixed' ? filter.kind : undefined })
  return (
    <Sheet open={open} onClose={onClose} title={kind === 'mixed' ? 'Add exercise' : `Add ${ACTIVITY[kind].label.toLowerCase()} exercise`}>
      <FilterBar value={filter} onChange={setFilter} equipment={equipment} autoFocus kinds={kind === 'mixed'} />
      {exercises && shown.length === 0 && <Text style={{ fontSize: 16, color: theme.color.muted, marginTop: theme.space.md }}>Nothing matches. Clear a filter, or add the exercise in Exercises.</Text>}
      {shown.map((e, i) => {
        const sore = [...e.primaryMuscles, ...e.secondaryMuscles].filter(m => hurt.has(m))
        return (
          <Animated.View key={e._id} entering={enter.item(i)} style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <View style={{ flex: 1 }}>
              <Row onPress={() => { onPick(e._id); setFilter({}); onClose() }} style={{ paddingVertical: theme.space.sm, paddingHorizontal: theme.space.xs }}>
                <Text style={{ fontSize: 18, fontWeight: '600' }}>{e.name}</Text>
                <Text style={{ color: theme.color.muted, fontSize: 15 }}>{e.primaryMuscles.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')} · {e.equipment}</Text>
                {sore.length > 0 && <Text style={{ fontSize: 14, color: theme.color.red }}>Injured: {sore.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')}</Text>}
              </Row>
            </View>
            <Star on={!!e.favourite} label={e.name} onChange={f => void favourite({ id: e._id, favourite: f })} />
          </Animated.View>
        )
      })}
    </Sheet>
  )
}
