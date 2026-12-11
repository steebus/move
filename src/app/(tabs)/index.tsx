import { useQuery } from 'convex/react'
import { router, useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated, { FadeIn, FadeInDown, ZoomIn } from 'react-native-reanimated'
import Svg, { Rect } from 'react-native-svg'
import { api } from '../../../convex/_generated/api'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { HatchDefs, hatch, Tick } from '@/components/ui/Hatch'
import { Row } from '@/components/ui/Row'
import { Sheet } from '@/components/ui/Sheet'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { useLayout } from '@/layout'
import { type Active, load } from '@/lib/activeSession'
import { dayKey } from '@/lib/calendar'
import { reminders } from '@/lib/reminders'
import { weekStart } from '@/lib/week'
import { syncReminders } from '@/platform'
import { GoalLine } from '@/components/goal/GoalLine'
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
  const injuries = useQuery(api.injuries.list, {})
  const current = useMemo(() => (injuries ?? []).filter(i => !i.resolvedOn), [injuries])
  const hurt = useMemo(() => current.filter(i => i.kind !== 'sickness'), [current])
  const sick = current.length - hurt.length
  const today = dayKey(new Date())
  const weekAhead = dayKey(new Date(Date.now() + 7 * 86_400_000))
  const upcoming = useQuery(api.plans.inRange, { from: today, to: weekAhead })
  const recent = useQuery(api.sessions.inRange, { from: weekStart(), to: weekStart() + 7 * 86_400_000 - 1 })
  const doneToday = new Set((recent ?? []).filter(r => dayKey(new Date(r.startedAt)) === today).map(r => r.workoutId))
  const climbing = useQuery(api.climbs.active, {})
  const goals = useQuery(api.goals.progress, { weekStart: weekStart() })
  // Re-plan the phone's reminders whenever plans or goals change. No-op on the web.
  useEffect(() => {
    if (!upcoming || !goals) return
    void syncReminders(reminders(upcoming.map(p => ({ ...p, done: p.date === today && doneToday.has(p.workoutId) })), goals, Date.now()))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upcoming, goals])
  const next = (upcoming ?? []).filter(p => !(p.date === today && doneToday.has(p.workoutId))).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? '')))[0]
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
      ) : climbing ? (
        <Animated.View entering={ZoomIn.springify()} style={[cardStyle, { backgroundColor: theme.color.highlight, gap: theme.space.md }]}>
          <Text style={{ fontSize: 22, fontWeight: '700' }}>Climbing session in progress</Text>
          <Button size="xl" label="Back to it" onPress={() => router.push('/climb/session')} />
        </Animated.View>
      ) : next?.date === today ? (
        <Animated.View entering={ZoomIn.springify()} style={[cardStyle, { backgroundColor: theme.color.highlight, gap: theme.space.md }]}>
          <Text style={{ fontSize: 17, fontWeight: '600' }}>Planned today{next.time ? ` · ${next.time}` : ''}</Text>
          <Text style={{ fontSize: 26, fontWeight: '700' }}>{next.workoutName}</Text>
          <Button size="xl" label="Start it" onPress={() => router.push({ pathname: '/session/coach', params: { workoutId: next.workoutId } })} />
          <Button kind="ghost" label="Start something else" onPress={() => setChoosing(true)} />
        </Animated.View>
      ) : (
        <View style={{ flexDirection: wide ? 'column' : 'column', gap: theme.space.md }}>
          <Button size="xl" label="Start workout" onPress={() => setChoosing(true)} />
          <Button size="lg" kind="secondary" label="Empty workout" onPress={() => router.push({ pathname: '/session/coach', params: { empty: '1' } })} />
          <View style={{ flexDirection: 'row', gap: theme.space.md }}>
            <Button size="lg" kind="secondary" label="Run" onPress={() => router.push('/runs')} style={{ flex: 1 }} />
            <Button size="lg" kind="secondary" label="Climb" onPress={() => router.push('/climbs')} style={{ flex: 1 }} />
          </View>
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
          <BodyMap mode="heat" levels={levels} injured={hurt} scale={wide ? 1.15 : 0.85} />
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
        {hurt.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 20, height: 20, borderWidth: 2.5, borderColor: theme.color.red }} />
            <Text style={{ fontSize: 15, color: theme.color.red }}>Injured</Text>
          </View>
        )}
      </View>
    </Animated.View>
  )

  const week = (recent ?? []).length
  const side = (
    <View style={{ gap: theme.space.lg }}>
      <View style={{ flexDirection: 'row', borderWidth: theme.rule, borderColor: theme.color.line }}>
        {[[week, week === 1 ? 'workout this week' : 'workouts this week'], [(sets ?? []).length, `sets, ${WINDOWS.find(w => w[0] === win)![1].toLowerCase()}`]].map(([v, l], i) => (
          <View key={String(l)} style={{ flex: 1, padding: theme.space.md, borderLeftWidth: i ? theme.rule : 0, borderColor: theme.color.line }}>
            <Text style={{ fontSize: 34, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{v}</Text>
            <Text style={{ fontSize: 15 }}>{l}</Text>
          </View>
        ))}
      </View>
      {next && next.date !== today && (
        <Row onPress={() => router.push('/calendar')} style={{ borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md }}>
          <Text style={{ fontSize: 15, fontWeight: '600' }}>Next planned</Text>
          <Text style={{ fontSize: 20, fontWeight: '700' }}>[{next.workoutName}] {new Date(next.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'long' })}{next.time ? ` ${next.time}` : ''}</Text>
        </Row>
      )}
      <View>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', marginBottom: theme.space.xs }}>This week</Text>
        {recent?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>Nothing logged yet this week.</Text>}
        {[...(recent ?? [])].reverse().map(r => (
          <Row key={r._id} onPress={() => (r.type === 'run' ? router.push('/runs') : r.type === 'climb' ? router.push('/climbs') : router.push({ pathname: '/session/[id]', params: { id: r._id } }))} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, paddingHorizontal: theme.space.xs }}>
            <Tick size={18} />
            <Text style={{ fontSize: 18, fontWeight: '600', flex: 1 }}>{r.workoutName}</Text>
            <Text style={{ fontSize: 15, color: theme.color.muted }}>{new Date(r.startedAt).toLocaleDateString(undefined, { weekday: 'short' })}</Text>
          </Row>
        ))}
      </View>
      <View>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', marginBottom: theme.space.xs }}>Goals</Text>
        {goals?.map(g => <GoalLine key={g._id} goal={g} />)}
        <Button kind={goals?.length === 0 ? 'next' : 'ghost'} label={goals?.length ? 'Edit goals' : 'Set a goal'} onPress={() => router.push('/goals')} style={{ alignSelf: 'flex-start' }} />
      </View>
      <Row onPress={() => router.push('/injuries')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: theme.rule, borderColor: current.length ? theme.color.red : theme.color.line, padding: theme.space.md }}>
        <Text style={{ fontSize: 18, fontWeight: '600', color: current.length ? theme.color.red : theme.color.text, flexShrink: 1 }}>
          {current.length ? [hurt.length && `${hurt.length} ${hurt.length === 1 ? 'injury' : 'injuries'} healing`, sick && 'Off sick'].filter(Boolean).join(' · ') : 'Injuries & sickness'}
        </Text>
        <Text style={{ fontSize: 16 }}>{current.length ? 'View' : 'Log one'} ›</Text>
      </Row>
    </View>
  )

  return (
    <Screen title="Move">
      <Text style={{ fontSize: 20, marginTop: -theme.space.md }}>
        {new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
      </Text>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.lg, alignItems: 'flex-start' }}>
          <View style={{ flex: 3 }}>{heat}</View>
          <View style={{ flex: 2, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line, gap: theme.space.lg }}>{start}{side}</View>
        </View>
      ) : (
        <>{start}{heat}{side}</>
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
