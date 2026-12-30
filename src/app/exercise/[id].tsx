import { useMutation, useQuery } from 'convex/react'
import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { go } from '@/components/ui/Wipe'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { AnimationButton } from '@/components/animation/AnimationButton'
import { AnimationPicker } from '@/components/animation/AnimationPicker'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { useLayout } from '@/layout'
import { animationFor } from '@/lib/animations'
import { shortSet } from '@/lib/circuit'
import { bests } from '@/lib/rules'
import { progress, repWeights } from '@/lib/progress'
import { NextWeightCard } from '@/components/exercise/NextWeightCard'
import { RepWeightChart } from '@/components/exercise/RepWeightChart'
import { ProgressChart } from '@/components/exercise/ProgressChart'
import { enter } from '@/motion'
import { display, theme } from '@/theme'

const BEST_LABELS = [['weight', 'Heaviest', 'kg'], ['reps', 'Most reps', ''], ['seconds', 'Longest', 's'], ['distance', 'Furthest', 'm'], ['e1rm', 'Est. 1RM', 'kg']] as const

export default function ExercisePage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const exercise = useQuery(api.exercises.get, { id: id as Id<'exercises'> })
  const history = useQuery(api.exercises.history, { id: id as Id<'exercises'> })
  const { wide } = useLayout()
  const setAnimation = useMutation(api.exercises.setAnimation)
  const [picking, setPicking] = useState(false)
  if (exercise === undefined) return null
  if (exercise === null) return <Screen title="Not found"><Text>That exercise doesn't exist any more.</Text></Screen>

  const b = bests((history ?? []).map(s => ({ ...s, sessionId: s.sessionId as string })))
  const series = progress(history ?? [])
  const lifts = exercise.tracks.includes('weight') && exercise.tracks.includes('reps')
  const spots = repWeights(history ?? [])
  const sessions = new Map<string, NonNullable<typeof history>>()
  for (const s of history ?? []) sessions.set(s.sessionId, [...(sessions.get(s.sessionId) ?? []), s])

  const details = (
    <View style={{ gap: theme.space.lg }}>
      {lifts && history && <NextWeightCard exercise={exercise} lastSetAt={history[0]?.completedAt} fresh={spots.length === 0} />}
      <Animated.View entering={enter.fade} style={{ gap: theme.space.sm }}>
        <Text style={{ fontSize: 16 }}>{exercise.equipment} · {exercise.type} · {exercise.pattern}</Text>
        {exercise.notes ? <Text style={{ fontSize: 17, color: theme.color.muted }}>{exercise.notes}</Text> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          <AnimationButton exercise={exercise} />
          <Button kind="ghost" label={animationFor(exercise) ? 'Change animation' : 'Pick an animation'} onPress={() => setPicking(true)} />
        </View>
        <AnimationPicker open={picking} onClose={() => setPicking(false)} name={exercise.name} current={exercise.animation}
          onPick={animation => void setAnimation({ id: exercise._id, animation })} />
        <BodyMap mode="show" primary={exercise.primaryMuscles} secondary={exercise.secondaryMuscles} scale={0.65} />
      </Animated.View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
        {BEST_LABELS.filter(([k]) => b[k] !== undefined).map(([k, label, unit], i) => {
          const value = `${Math.round(b[k]! * 10) / 10}${unit && ` ${unit}`}`
          return (
            <Animated.View key={k} entering={enter.item(i)} style={[cardStyle, { paddingVertical: 10, minWidth: 100, flexGrow: 1, gap: 2 }]}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.color.muted }}>{label}</Text>
              {k === 'e1rm' ? (
                // The estimate is circled in red ballpoint, the way you'd mark a best in a paper log.
                <View style={{ alignSelf: 'flex-start', borderWidth: 2, borderColor: theme.color.red, borderRadius: 999, paddingHorizontal: 12, transform: [{ rotate: '-3deg' }] }}>
                  <Text style={{ fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
              )}
            </Animated.View>
          )
        })}
      </View>
      <ProgressChart {...series} />
      {series.metric === 'e1rm' && <ProgressChart {...progress(history ?? [], 'weight')} label="Working weight" />}
      {series.points.length === 1 && <Text style={{ fontSize: 16, color: theme.color.muted }}>Charts over time start after your second session.</Text>}
      {spots.length > 0 && <RepWeightChart spots={spots} />}
    </View>
  )

  const log = (
    <View style={{ gap: theme.space.lg }}>
      <Text accessibilityRole="header" style={display(24)}>History</Text>
      {history === undefined && <Text style={{ color: theme.color.muted, fontSize: 17 }}>Reading your log…</Text>}
      {history?.length === 0 && <Text style={{ color: theme.color.muted, fontSize: 17 }}>Not logged yet.</Text>}
      {[...sessions.values()].map(sets => (
        <View key={sets[0].sessionId}>
          <Text style={{ fontSize: 16, fontWeight: '700', borderBottomWidth: theme.rule, borderColor: theme.color.line, paddingBottom: 4 }}>
            {new Date(sets[0].startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
          </Text>
          {[...sets].reverse().map((s, i) => (
            <View key={s._id} style={{ flexDirection: 'row', gap: theme.space.md, paddingVertical: 4, borderBottomWidth: theme.rule / 2, borderColor: theme.color.grid }}>
              <Text style={{ width: 28, fontSize: 16, color: theme.color.muted, fontVariant: ['tabular-nums'] }}>{i + 1}</Text>
              <Text style={{ fontSize: 16, fontVariant: ['tabular-nums'] }}>{shortSet(s)}</Text>
            </View>
          ))}
        </View>
      ))}
    </View>
  )

  return (
    <Screen title={exercise.name} edges={['bottom']} right={<Button kind="secondary" label="Edit" onPress={() => go({ pathname: "/exercise/edit", params: { id: exercise._id } })} />}>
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
