import { useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { BodyMap } from '@/components/body/BodyMap'
import { formatSet } from '@/components/coach/LoggedSets'
import { Button } from '@/components/ui/Button'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { useLayout } from '@/layout'
import { bests } from '@/lib/rules'
import { theme } from '@/theme'

const BEST_LABELS = [['weight', 'Heaviest', 'kg'], ['reps', 'Most reps', ''], ['seconds', 'Longest', 's'], ['distance', 'Furthest', 'm'], ['e1rm', 'Est. 1RM', 'kg']] as const

export default function ExercisePage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const exercise = useQuery(api.exercises.get, { id: id as Id<'exercises'> })
  const history = useQuery(api.exercises.history, { id: id as Id<'exercises'> })
  const { wide } = useLayout()
  if (exercise === undefined) return null
  if (exercise === null) return <Screen title="Not found"><Text>That exercise doesn't exist any more.</Text></Screen>

  const b = bests((history ?? []).map(s => ({ ...s, sessionId: s.sessionId as string })))
  const sessions = new Map<string, NonNullable<typeof history>>()
  for (const s of history ?? []) sessions.set(s.sessionId, [...(sessions.get(s.sessionId) ?? []), s])

  const details = (
    <View style={{ gap: theme.space.lg }}>
      <Animated.View entering={ZoomIn.springify().damping(16)} style={cardStyle}>
        <Text style={{ color: theme.color.muted }}>{exercise.equipment} · {exercise.type} · {exercise.pattern}</Text>
        {exercise.notes ? <Text style={{ color: theme.color.text }}>{exercise.notes}</Text> : null}
        <BodyMap mode="show" primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} scale={0.7} />
      </Animated.View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
        {BEST_LABELS.filter(([k]) => b[k] !== undefined).map(([k, label, unit], i) => (
          <Animated.View key={k} entering={FadeInDown.delay(i * 60).springify()} style={[cardStyle, { minWidth: 130, flexGrow: 1 }]}>
            <Text style={{ color: theme.color.muted, fontWeight: '600' }}>{label}</Text>
            <Text style={{ fontSize: 26, fontWeight: '800', color: theme.color.text }}>{Math.round(b[k]! * 10) / 10}{unit && ` ${unit}`}</Text>
          </Animated.View>
        ))}
      </View>
    </View>
  )

  const log = (
    <View style={{ gap: theme.space.md }}>
      <Text style={{ fontSize: 20, fontWeight: '800', color: theme.color.text }}>History</Text>
      {history?.length === 0 && <Text style={{ color: theme.color.muted }}>Not logged yet.</Text>}
      {[...sessions.values()].map(sets => (
        <View key={sets[0].sessionId} style={cardStyle}>
          <Text style={{ fontWeight: '700', color: theme.color.text }}>{new Date(sets[0].startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
          {[...sets].reverse().map(s => <Text key={s._id} style={{ color: theme.color.muted }}>{formatSet(s)}</Text>)}
        </View>
      ))}
    </View>
  )

  return (
    <Screen title={exercise.name} edges={['bottom']} right={<Button kind="secondary" label="Edit" onPress={() => router.push({ pathname: "/exercise/edit", params: { id: exercise._id } })} />}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.lg, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>{details}</View>
          <View style={{ flex: 1 }}>{log}</View>
        </View>
      ) : (
        <>{details}{log}</>
      )}
    </Screen>
  )
}
