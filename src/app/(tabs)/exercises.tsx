import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { FilterBar } from '@/components/exercise/FilterBar'
import { Button } from '@/components/ui/Button'
import { Row } from '@/components/ui/Row'
import { Columns, Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { type ExerciseFilter, filterExercises } from '@/lib/filter'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { enter, layout } from '@/motion'
import { theme } from '@/theme'

export default function ExercisesScreen() {
  const exercises = useQuery(api.exercises.list)
  const injuries = useQuery(api.injuries.list, {})
  const [filter, setFilter] = useState<ExerciseFilter>({})
  const equipment = useMemo(() => [...new Set((exercises ?? []).map(e => e.equipment).filter(Boolean))], [exercises])
  const hurt = new Set((injuries ?? []).filter(i => !i.resolvedOn).map(i => i.muscle))
  const shown = filterExercises(exercises ?? [], filter)
  const missing = useQuery(api.seed.missingStarters, {})
  const addStarters = useMutation(api.seed.addMissingStarters)
  return (
    <Screen title="Exercises" right={<Button label="New exercise" onPress={() => router.push('/exercise/edit')} />}>
      <FilterBar value={filter} onChange={setFilter} equipment={equipment} />
      {(missing ?? []).length > 0 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.space.sm, borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md }}>
          <Text style={{ fontSize: 16, flexShrink: 1 }}>New in the starter library: {missing!.length} climbing and running exercises (circuit wall, boulders, hangboard, runs).</Text>
          <Button kind="next" label="Add them" onPress={() => void addStarters({})} />
        </View>
      )}
      {/* Climbing sessions and runs have logs of their own: they sit here with the exercises, not only on Home. */}
      {!filter.q && !filter.muscle && !filter.equipment && (
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <Row onPress={() => router.push('/climbs')} style={{ flex: 1, borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md, backgroundColor: theme.color.shade }}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>Climbing</Text>
            <Text style={{ fontSize: 14, color: theme.color.muted }}>Tops by colour, training</Text>
          </Row>
          <Row onPress={() => router.push('/runs')} style={{ flex: 1, borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md, backgroundColor: theme.color.shade }}>
            <Text style={{ fontSize: 18, fontWeight: '700' }}>Runs</Text>
            <Text style={{ fontSize: 14, color: theme.color.muted }}>Distance, pace, intervals</Text>
          </Row>
        </View>
      )}
      {exercises === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {exercises?.length === 0 && <Text style={{ color: theme.color.muted }}>No exercises yet. Add your first one.</Text>}
      {exercises && exercises.length > 0 && (
        <Text style={{ fontSize: 15, color: theme.color.muted }}>{shown.length} of {exercises.length}</Text>
      )}
      <Columns>
        {shown.map((e, i) => {
          const sore = [...e.primaryMuscles, ...e.secondaryMuscles].filter(m => hurt.has(m))
          return (
            <Animated.View key={e._id} entering={enter.item(i)} layout={layout}>
              <Row onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: e._id } })}
                style={{ borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md, gap: 2 }}>
                <Text style={{ fontSize: 20, fontWeight: '700' }}>{e.name}</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.space.md }}>
                  {e.primaryMuscles.map(m => <Text key={m} style={{ fontSize: 15 }}>{MUSCLE_LABELS[m as Muscle] ?? m}</Text>)}
                  <Text style={{ color: theme.color.muted, fontSize: 15 }}>{e.equipment}</Text>
                </View>
                {sore.length > 0 && <Text style={{ fontSize: 14, color: theme.color.red }}>Uses an injured area: {sore.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')}</Text>}
              </Row>
            </Animated.View>
          )
        })}
      </Columns>
    </Screen>
  )
}
