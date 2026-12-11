import { useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { useLayout } from '@/layout'
import { shortSet } from '@/lib/circuit'
import { bests } from '@/lib/rules'
import { progress } from '@/lib/progress'
import { ProgressChart } from '@/components/exercise/ProgressChart'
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
  const series = progress(history ?? [])
  const sessions = new Map<string, NonNullable<typeof history>>()
  for (const s of history ?? []) sessions.set(s.sessionId, [...(sessions.get(s.sessionId) ?? []), s])

  const details = (
    <View style={{ gap: theme.space.lg }}>
      <Animated.View entering={ZoomIn.springify().damping(16)} style={{ gap: theme.space.sm }}>
        <Text style={{ fontSize: 18 }}>{exercise.equipment} · {exercise.type} · {exercise.pattern}</Text>
        {exercise.notes ? <Text style={{ fontSize: 17, color: theme.color.muted }}>{exercise.notes}</Text> : null}
        <BodyMap mode="show" primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} scale={0.8} />
      </Animated.View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
        {BEST_LABELS.filter(([k]) => b[k] !== undefined).map(([k, label, unit], i) => {
          const value = `${Math.round(b[k]! * 10) / 10}${unit && ` ${unit}`}`
          return (
            <Animated.View key={k} entering={FadeInDown.delay(i * 60).springify()} style={[cardStyle, { minWidth: 140, flexGrow: 1, gap: 2 }]}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>{label}</Text>
              {k === 'e1rm' ? (
                // The estimate is circled in red ballpoint, the way you'd mark a best in a paper log.
                <View style={{ alignSelf: 'flex-start', borderWidth: 2, borderColor: theme.color.red, borderRadius: 999, paddingHorizontal: 12, transform: [{ rotate: '-3deg' }] }}>
                  <Text style={{ fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 30, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
              )}
            </Animated.View>
          )
        })}
      </View>
      <ProgressChart {...series} />
    </View>
  )

  const log = (
    <View style={{ gap: theme.space.lg }}>
      <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '700' }}>History</Text>
      {history === undefined && <Text style={{ color: theme.color.muted, fontSize: 17 }}>Reading your log…</Text>}
      {history?.length === 0 && <Text style={{ color: theme.color.muted, fontSize: 17 }}>Not logged yet.</Text>}
      {[...sessions.values()].map(sets => (
        <View key={sets[0].sessionId}>
          <Text style={{ fontSize: 19, fontWeight: '700', borderBottomWidth: theme.rule, borderColor: theme.color.line, paddingBottom: 4 }}>
            {new Date(sets[0].startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
          </Text>
          {[...sets].reverse().map((s, i) => (
            <View key={s._id} style={{ flexDirection: 'row', gap: theme.space.md, paddingVertical: 6, borderBottomWidth: theme.rule / 2, borderColor: theme.color.grid }}>
              <Text style={{ width: 28, fontSize: 17, color: theme.color.muted, fontVariant: ['tabular-nums'] }}>{i + 1}</Text>
              <Text style={{ fontSize: 17, fontVariant: ['tabular-nums'] }}>{shortSet(s)}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  )

  return (
    <Screen title={exercise.name} edges={['bottom']} right={<Button kind="secondary" label="Edit" onPress={() => router.push({ pathname: "/exercise/edit", params: { id: exercise._id } })} />}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.xl, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>{details}</View>
          <View style={{ width: theme.rule, alignSelf: 'stretch', backgroundColor: theme.color.line }} />
          <View style={{ flex: 1 }}>{log}</View>
        </View>
      ) : (
        <>{details}{log}</>
      )}
    </Screen>
  )
}
