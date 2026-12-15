import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useMemo } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Block } from '../../../convex/schema'
import { Button } from '@/components/ui/Button'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { BodyMap } from '@/components/body/BodyMap'
import { useLayout } from '@/layout'
import { durationLabel, workoutStats } from '@/lib/workoutStats'
import { CLIMB_TRAINING } from '@/lib/climb'
import { enter } from '@/motion'
import { display, theme } from '@/theme'

const describe = (b: Block) =>
  b.kind === 'timed'
    ? `Timed ${b.rounds}×${b.workSec}/${b.restSec}s`
    : `${b.exercises.length === 1 ? 'Sets' : b.exercises.length === 2 ? 'Superset' : `Circuit of ${b.exercises.length}`} · ${b.rounds ?? 'open'} rounds`

/** Your workouts, then the other ways to train: a climbing session, a run, and the climbing training presets. */
export default function WorkoutsScreen() {
  const workouts = useQuery(api.workouts.list)
  const all = useQuery(api.exercises.list)
  const climbing = useQuery(api.climbs.active, {})
  const training = useMutation(api.climbs.trainingWorkout)
  const exercises = useMemo(() => new Map((all ?? []).map(e => [e._id as string, e])), [all])
  const { columns } = useLayout()
  const made = new Set((workouts ?? []).map(w => w.name))
  const glance = (blocks: Block[]) => {
    const st = workoutStats(blocks, id => exercises.get(id))
    return `${st.open ? '≈ ' : '~'}${durationLabel(st.seconds)} · ${st.exercises} ${st.exercises === 1 ? 'exercise' : 'exercises'} · ${st.sets} ${st.sets === 1 ? 'set' : 'sets'}`
  }
  return (
    <Screen title="Workouts" right={<View style={{ flexDirection: 'row', gap: theme.space.sm }}><Button kind="secondary" label="Generate" onPress={() => router.push('/workout/generate')} /><Button label="New" onPress={() => router.push('/workout/edit')} /></View>}>
      {workouts?.length === 0 && <Text style={{ color: theme.color.muted }}>No workouts yet. Build one from blocks: straight sets, supersets, circuits or Tabata.</Text>}
      <Columns>
        {(workouts ?? []).map((w, i) => (
          <Animated.View key={w._id} entering={enter.item(i)}>
            <View style={[cardStyle, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.space.md, padding: 14 }]}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${w.name}`} onPress={() => router.push({ pathname: '/workout/edit', params: { id: w._id } })}
                style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: theme.space.md, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text numberOfLines={1} style={{ fontSize: 18, fontWeight: '700', color: theme.color.text }}>{w.name}{w.goal ? <Text style={{ fontSize: 14, color: theme.color.accent }}>  {w.goal}</Text> : null}</Text>
                  <Text numberOfLines={1} style={{ fontSize: 14, color: theme.color.muted }}>{w.blocks.map(describe).join(' + ')}</Text>
                  {all && <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{glance(w.blocks)}</Text>}
                </View>
                {all && columns > 1 && <BodyMap mode="heat" levels={workoutStats(w.blocks, id => exercises.get(id)).levels} scale={0.12} />}
              </Pressable>
              <Button kind="secondary" label="Start" onPress={() => router.push({ pathname: '/session/coach', params: { workoutId: w._id } })} />
            </View>
          </Animated.View>
        ))}
      </Columns>

      <View style={{ gap: theme.space.sm }}>
        <Text accessibilityRole="header" style={display(28)}>Climbing & running</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          <Button kind={climbing ? 'next' : 'secondary'} label={climbing ? 'Back to climbing' : 'Climbing session'} onPress={() => router.push('/climb/session')} style={{ flexGrow: 1 }} />
          <Button kind="secondary" label="Log a run" onPress={() => router.push('/run/log')} style={{ flexGrow: 1 }} />
          <Button kind="secondary" label="Run intervals" onPress={() => router.push('/run/intervals')} style={{ flexGrow: 1 }} />
        </View>
        {CLIMB_TRAINING.filter(([, name]) => !made.has(name)).map(([kind, name, detail]) => (
          <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '600' }}>{name}</Text>
              <Text style={{ fontSize: 14, color: theme.color.muted }}>{detail}</Text>
            </View>
            <Button kind="secondary" label="Start" onPress={async () => router.push({ pathname: '/session/coach', params: { workoutId: await training({ kind }) } })} />
          </View>
        ))}
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <Button kind="ghost" label="Climbing log" onPress={() => router.push('/climbs')} />
          <Button kind="ghost" label="Runs log" onPress={() => router.push('/runs')} />
        </View>
      </View>
    </Screen>
  )
}
