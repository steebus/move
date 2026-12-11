import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import type { Id } from '../../convex/_generated/dataModel'
import { ExercisePicker } from '@/components/exercise/ExercisePicker'
import { GoalLine } from '@/components/goal/GoalLine'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { weekStart } from '@/lib/week'
import { theme } from '@/theme'

/** Habit goals (workouts a week) and lift goals (a weight on one exercise), checked against what you've logged. */
export default function Goals() {
  const goals = useQuery(api.goals.progress, { weekStart: weekStart() })
  const create = useMutation(api.goals.create)
  const remove = useMutation(api.goals.remove)
  const [perWeek, setPerWeek] = useState('3')
  const [weight, setWeight] = useState('')
  const [exerciseId, setExerciseId] = useState<Id<'exercises'>>()
  const exercise = useQuery(api.exercises.get, exerciseId ? { id: exerciseId } : 'skip')
  const [picking, setPicking] = useState(false)
  const n = (s: string) => Number(s.replace(',', '.'))

  return (
    <Screen title="Goals" edges={['bottom']}>
      {goals === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {goals?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>No goals yet. Set one below.</Text>}
      {goals?.map(g => (
        <View key={g._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          <View style={{ flex: 1 }}><GoalLine goal={g} /></View>
          <Button kind="ghost" label="Remove" onPress={() => void remove({ id: g._id })} />
        </View>
      ))}

      <View style={{ gap: theme.space.sm, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>Workouts a week</Text>
        <View style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'flex-end' }}>
          <View style={{ width: 110 }}><Field label="How many" value={perWeek} onChangeText={setPerWeek} keyboardType="number-pad" /></View>
          <Button kind={goals?.some(g => g.kind === 'habit') ? 'secondary' : 'next'} label="Set goal" disabled={!(n(perWeek) >= 1 && n(perWeek) <= 14)}
            onPress={() => void create({ goal: { kind: 'habit', perWeek: Math.round(n(perWeek)) } })} />
        </View>
      </View>

      <View style={{ gap: theme.space.sm, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>Lift a weight</Text>
        <Button kind="secondary" label={exercise ? exercise.name : 'Choose exercise'} onPress={() => setPicking(true)} />
        <View style={{ flexDirection: 'row', gap: theme.space.sm, alignItems: 'flex-end' }}>
          <View style={{ width: 110 }}><Field label="Weight (kg)" value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder="100" /></View>
          <Button label="Set goal" disabled={!exerciseId || !(n(weight) > 0)} onPress={() => {
            void create({ goal: { kind: 'lift', exerciseId: exerciseId!, weight: n(weight) } })
            setWeight(''); setExerciseId(undefined)
          }} />
        </View>
      </View>
      <ExercisePicker open={picking} onClose={() => setPicking(false)} onPick={setExerciseId} />
    </Screen>
  )
}
