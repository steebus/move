import { useQuery } from 'convex/react'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Sheet } from '@/components/ui/Sheet'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { useLayout } from '@/layout'
import { type Active, load } from '@/lib/activeSession'
import { heatLevel, type Level, muscleSets, type Window, windowRange } from '@/lib/heat'
import { theme } from '@/theme'

const WINDOWS: [Window, string][] = [['week', 'This week'], ['month', '30 days'], ['recent', 'Last 72 h']]
const LEGEND = ['Not trained', 'Under 10 sets', '10–20 sets', 'Over 20']

export default function Home() {
  const [win, setWin] = useState<Window>('week')
  const [active, setActive] = useState<Active | null>(null)
  const [choosing, setChoosing] = useState(false)
  const { wide } = useLayout()
  useFocusEffect(useCallback(() => { void load().then(setActive) }, []))

  const range = useMemo(() => windowRange(win, new Date()), [win])
  const sets = useQuery(api.sessions.setsSince, { from: range.from })
  const ids = useMemo(() => [...new Set((sets ?? []).map(s => s.exerciseId))], [sets])
  const exercises = useQuery(api.exercises.many, ids.length ? { ids } : 'skip')
  const workouts = useQuery(api.workouts.list, choosing ? {} : 'skip')
  const levels = useMemo(() => {
    const muscles = new Map((exercises ?? []).map(e => [e._id as string, { primary: e.primaryMuscles, secondary: e.secondaryMuscles }]))
    const counts = muscleSets(sets ?? [], muscles, range.from, Date.now())
    return Object.fromEntries(Object.entries(counts).map(([m, n]) => [m, heatLevel(n / range.weeks, win)])) as Record<string, Level>
  }, [sets, exercises, range, win])

  const start = (
    <View style={{ gap: theme.space.md }}>
      {active ? (
        <Animated.View entering={ZoomIn.springify()} style={[cardStyle, { backgroundColor: theme.color.accent }]}>
          <Text style={{ color: theme.color.accentText, fontSize: 20, fontWeight: '800' }}>Workout in progress</Text>
          <Button kind="secondary" size="lg" label="Resume" onPress={() => router.push('/session/coach')} />
        </Animated.View>
      ) : (
        <>
          <Button size="xl" label="Start workout" onPress={() => setChoosing(true)} />
          <Button size="lg" kind="secondary" label="Empty workout" onPress={() => router.push({ pathname: '/session/coach', params: { empty: '1' } })} />
        </>
      )}
    </View>
  )

  const heat = (
    <Animated.View entering={FadeInDown.springify()} style={[cardStyle, { gap: theme.space.md }]}>
      <Text style={{ fontSize: 18, fontWeight: '800', color: theme.color.text }}>What you've trained</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
        {WINDOWS.map(([w, label]) => <Chip key={w} label={label} selected={win === w} onPress={() => setWin(w)} />)}
      </View>
      <BodyMap mode="heat" levels={levels} scale={wide ? 0.9 : 0.75} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md, justifyContent: 'center' }}>
        {(win === 'recent' ? ['Rested', '1–3 sets', '4–8 sets', '9+'] : LEGEND).map((l, i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: i ? theme.color.heat[i] : theme.color.line }} />
            <Text style={{ color: theme.color.muted, fontSize: 13 }}>{l}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  )

  return (
    <Screen title="Move">
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.lg, alignItems: 'flex-start' }}>
          <View style={{ flex: 3 }}>{heat}</View>
          <View style={{ flex: 2 }}>{start}</View>
        </View>
      ) : (
        <>{start}{heat}</>
      )}
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Start a workout">
        {workouts?.length === 0 && <Text style={{ color: theme.color.muted }}>No workouts yet. Build one in the Workouts tab.</Text>}
        {(workouts ?? []).map(w => (
          <Pressable key={w._id} onPress={() => { setChoosing(false); router.push({ pathname: '/session/coach', params: { workoutId: w._id } }) }}
            style={({ pressed }) => ({ paddingVertical: theme.space.md, borderBottomWidth: 1, borderColor: theme.color.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: theme.color.text }}>{w.name}</Text>
            <Text style={{ color: theme.color.muted }}>{w.blocks.length} blocks</Text>
          </Pressable>
        ))}
      </Sheet>
    </Screen>
  )
}
