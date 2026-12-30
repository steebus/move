import { useMutation, useQuery } from 'convex/react'
import { go } from '@/components/ui/Wipe'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { Feather } from '@expo/vector-icons'
import { KindIcon } from '@/components/activity/KindPicker'
import { FilterBar } from '@/components/exercise/FilterBar'
import { Star } from '@/components/ui/Star'
import { DEFAULT_SORT, type Sort, doneLabel, sortItems, usageLabel } from '@/lib/sort'
import { exerciseKind } from '@/lib/activity'
import { Button } from '@/components/ui/Button'
import { Row } from '@/components/ui/Row'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { type ExerciseFilter, filterExercises } from '@/lib/filter'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { soreFrom } from '@/lib/injuries'
import { enter, layout } from '@/motion'
import { theme } from '@/theme'

export default function ExercisesScreen() {
  const exercises = useQuery(api.exercises.list)
  const injuries = useQuery(api.injuries.list, {})
  const [filter, setFilter] = useState<ExerciseFilter>({})
  const equipment = useMemo(() => [...new Set((exercises ?? []).map(e => e.equipment).filter(Boolean))], [exercises])
  const usage = useQuery(api.exercises.usage, {})
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const now = Date.now()
  const shown = sortItems(filterExercises(exercises ?? [], filter), sort, id => usage?.[id], now)
  const missing = useQuery(api.seed.missingStarters, {})
  const favourite = useMutation(api.exercises.setFavourite)
  const addStarters = useMutation(api.seed.addMissingStarters)
  return (
    <Screen title="Exercises" right={<Button label="New" accessibilityLabel="New exercise" onPress={() => go('/exercise/edit')} />}>
      <FilterBar value={filter} onChange={setFilter} equipment={equipment} sort={{ value: sort, onChange: setSort }} />
      {(missing ?? []).length > 0 && (
        <View style={[cardStyle, { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.space.sm }]}>
          <Text style={{ fontSize: 16, flexShrink: 1 }}>New in the starter library: {missing!.length} climbing and running exercises (circuit wall, boulders, hangboard, runs).</Text>
          <Button label="Add them" onPress={() => void addStarters({})} />
        </View>
      )}
      {exercises === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {exercises?.length === 0 && <Text style={{ color: theme.color.muted }}>No exercises yet. Add your first one.</Text>}
      {exercises && shown.length < exercises.length && (
        <Text style={{ fontSize: 15, color: theme.color.muted }}>{shown.length} of {exercises.length}</Text>
      )}
      <Columns>
        {shown.map((e, i) => {
          const sore = soreFrom(e, injuries ?? [])
          return (
            <Animated.View key={e._id} entering={enter.item(i)} layout={layout}>
              <Row onPress={() => go({ pathname: '/exercise/[id]', params: { id: e._id } })}
                style={[cardStyle, { gap: 2, paddingVertical: 10 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, marginVertical: -8, marginRight: -8 }}>
                  <KindIcon kind={exerciseKind(e)} />
                  <Text style={{ fontSize: 17, fontWeight: '700', flex: 1 }}>{e.name}</Text>
                  {sort.key !== 'times' && !!usageLabel(sort.key, usage?.[e._id], now) && <Text style={{ fontSize: 14, fontWeight: '700', color: theme.color.accent, fontVariant: ['tabular-nums'] }}>{usageLabel(sort.key, usage?.[e._id], now)}</Text>}
                  <Star on={!!e.favourite} label={e.name} onChange={f => void favourite({ id: e._id, favourite: f })} />
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 10 }}>
                  {e.primaryMuscles.map(m => <Text key={m} style={{ fontSize: 14, color: theme.color.accent, fontWeight: '600' }}>{MUSCLE_LABELS[m as Muscle] ?? m}</Text>)}
                  <Text style={{ color: theme.color.muted, fontSize: 14 }}>{e.equipment}</Text>
                  {usage && <Text style={{ fontSize: 14, color: theme.color.muted, fontVariant: ['tabular-nums'] }}>· {doneLabel(usage[e._id], now)}</Text>}
                </View>
                {sore.length > 0 && (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Feather name="alert-triangle" size={13} color={theme.color.red} />
                    <Text style={{ fontSize: 14, color: theme.color.red, flexShrink: 1 }}>Injured: {sore.join(', ')}</Text>
                  </View>
                )}
              </Row>
            </Animated.View>
          )
        })}
      </Columns>
    </Screen>
  )
}
