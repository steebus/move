import { useQuery } from 'convex/react'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import Svg, { Rect } from 'react-native-svg'
import { api } from '../../../convex/_generated/api'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { HatchDefs, hatch } from '@/components/ui/Hatch'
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
  const [active, setActive] = useState<Active | null | undefined>(undefined) // undefined until storage has answered
  const [choosing, setChoosing] = useState(false)
  const { wide } = useLayout()
  useFocusEffect(useCallback(() => { void load().then(setActive) }, []))

  const range = useMemo(() => windowRange(win, new Date()), [win])
  const sets = useQuery(api.sessions.setsSince, { from: range.from })
  const ids = useMemo(() => [...new Set((sets ?? []).map(s => s.exerciseId))], [sets])
  const exercises = useQuery(api.exercises.many, ids.length ? { ids } : 'skip')
  const workouts = useQuery(api.workouts.list, choosing ? {} : 'skip')
  const loaded = sets !== undefined && (ids.length === 0 || exercises !== undefined)
  const levels = useMemo(() => {
    const muscles = new Map((exercises ?? []).map(e => [e._id as string, { primary: e.primaryMuscles, secondary: e.secondaryMuscles }]))
    const counts = muscleSets(sets ?? [], muscles, range.from, Date.now())
    return Object.fromEntries(Object.entries(counts).map(([m, n]) => [m, heatLevel(n / range.weeks, win)])) as Record<string, Level>
  }, [sets, exercises, range, win])

  const start = active === undefined ? <View style={{ height: 76 }} /> : (
    <View style={{ gap: theme.space.md }}>
      {active ? (
        <Animated.View entering={ZoomIn.springify()} style={[cardStyle, { backgroundColor: theme.color.highlight, gap: theme.space.md }]}>
          <Text style={{ fontSize: 22, fontWeight: '700' }}>Workout in progress</Text>
          <Button size="xl" label="Resume" onPress={() => router.push('/session/coach')} />
        </Animated.View>
      ) : (
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: theme.space.md }}>
          <Button size="xl" label="Start workout" onPress={() => setChoosing(true)} style={{ flex: wide ? 2 : undefined }} />
          <Button size="lg" kind="secondary" label="Empty workout" onPress={() => router.push({ pathname: '/session/coach', params: { empty: '1' } })} style={{ flex: wide ? 1 : undefined }} />
        </View>
      )}
    </View>
  )

  const heat = (
    <Animated.View entering={FadeInDown.springify()} style={{ gap: theme.space.md }}>
      <Text accessibilityRole="header" style={{ fontSize: 28, fontWeight: '700' }}>What you've trained</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around' }}>
        {WINDOWS.map(([w, label]) => <Chip key={w} label={label} selected={win === w} onPress={() => setWin(w)} />)}
      </View>
      {loaded ? (
        <Animated.View entering={FadeIn}>
          <BodyMap mode="heat" levels={levels} scale={wide ? 1 : 0.85} />
        </Animated.View>
      ) : (
        <View style={{ height: 400 * (wide ? 1 : 0.85), alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.color.muted, fontSize: 17 }}>Reading your log…</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md, justifyContent: 'center' }}>
        {(win === 'recent' ? ['Rested', '1–3 sets', '4–8 sets', '9+'] : LEGEND).map((l, i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Svg width={22} height={22}>
              <HatchDefs />
              <Rect x={1} y={1} width={20} height={20} fill={i ? hatch(i as 1 | 2 | 3) : 'none'} stroke={theme.color.text} strokeWidth={1.5} />
            </Svg>
            <Text style={{ fontSize: 15 }}>{l}</Text>
          </View>
        ))}
      </View>
    </Animated.View>
  )

  return (
    <Screen title="Move">
      <Text style={{ fontSize: 20, marginTop: -theme.space.md }}>
        {new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
      </Text>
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
          <Pressable key={w._id} accessibilityRole="button" onPress={() => { setChoosing(false); router.push({ pathname: '/session/coach', params: { workoutId: w._id } }) }}
            style={({ pressed }) => ({ paddingVertical: theme.space.md, minHeight: 56, borderBottomWidth: theme.rule, borderColor: theme.color.line, backgroundColor: pressed ? theme.color.highlight : 'transparent' })}>
            <Text style={{ fontSize: 20, fontWeight: '700' }}>{w.name}</Text>
            <Text style={{ color: theme.color.muted, fontSize: 15 }}>{w.blocks.length} {w.blocks.length === 1 ? 'block' : 'blocks'}</Text>
          </Pressable>
        ))}
      </Sheet>
    </Screen>
  )
}
