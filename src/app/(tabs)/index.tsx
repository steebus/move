import { useQuery } from 'convex/react'
import { router, useFocusEffect } from 'expo-router'
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { Feather } from '@expo/vector-icons'
import { api } from '../../../convex/_generated/api'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { hatch, Tick } from '@/components/ui/Hatch'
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
import { enter } from '@/motion'
import { display, theme } from '@/theme'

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
  const sickness = current.find(i => i.kind === 'sickness')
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

  const hero = (bg: string, children: ReactNode) => (
    <Animated.View entering={enter.item()} style={{ backgroundColor: bg, borderRadius: theme.radius.lg, padding: theme.space.xl, gap: theme.space.md, boxShadow: theme.lift }}>
      {children}
    </Animated.View>
  )
  const onCobalt = { color: theme.color.accentText }
  const start = active === undefined ? <View style={{ height: 180 }} /> : active ? hero(theme.color.highlight, <>
    <Text style={[display(34), { color: theme.color.ink }]}>Workout in progress</Text>
    <Button size="xl" label="Resume" onPress={() => router.push('/session/coach')} />
  </>) : climbing ? hero(theme.color.highlight, <>
    <Text style={[display(34), { color: theme.color.ink }]}>Climbing session in progress</Text>
    <Button size="xl" label="Back to it" onPress={() => router.push('/climb/session')} />
  </>) : sickness ? hero(theme.color.sickSoft, <>
    <Text style={[display(40), { color: theme.color.sickText }]}>Rest day</Text>
    <Text style={{ fontSize: 17, color: theme.color.sickText }}>Off sick since {new Date(sickness.startedOn + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}{sickness.note ? ` · ${sickness.note}` : ''}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
      <Button label="I'm better" onPress={() => router.push({ pathname: '/injury/edit', params: { id: sickness._id } })} />
      <Button kind="secondary" label="Train anyway" onPress={() => setChoosing(true)} />
    </View>
  </>) : next?.date === today ? hero(theme.color.accent, <>
    <Text style={[{ fontSize: 15, fontWeight: '700', opacity: 0.8 }, onCobalt]}>Planned today{next.time ? ` · ${next.time}` : ''}</Text>
    <Text style={[display(44), onCobalt]}>{next.workoutName}</Text>
    <Button kind="next" size="xl" label="Start it" onPress={() => router.push({ pathname: '/session/coach', params: { workoutId: next.workoutId } })} />
    <Pressable accessibilityRole="button" onPress={() => setChoosing(true)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
      <Text style={[{ fontWeight: '700', textDecorationLine: 'underline' }, onCobalt]}>Start something else</Text>
    </Pressable>
  </>) : hero(theme.color.accent, <>
    <Text style={[display(44), onCobalt]}>Ready when you are</Text>
    <Button kind="next" size="xl" label="Start workout" onPress={() => setChoosing(true)} />
    <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
      {([['Freestyle', () => router.push({ pathname: '/session/coach', params: { empty: '1' } })], ['Run', () => router.push('/runs')], ['Climb', () => router.push('/climbs')]] as const).map(([l, go]) => (
        <Pressable key={l} accessibilityRole="button" onPress={go} style={({ pressed }) => ({ flex: 1, minHeight: 52, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.onAccentPress : theme.color.onAccentHover })}>
          <Text style={[{ fontWeight: '700', fontSize: 16 }, onCobalt]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  </>)

  // The hero already says it when nothing is in progress.
  const sickBanner = sickness && (active || climbing) && (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/injury/edit', params: { id: sickness._id } })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, backgroundColor: theme.color.sickSoft, borderRadius: theme.radius.md, padding: theme.space.lg }}>
      <Feather name="thermometer" size={24} color={theme.color.sick} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 18, fontWeight: '700', color: theme.color.sickText }}>Sick since {new Date(sickness.startedOn + 'T12:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
        <Text style={{ color: theme.color.sickText }}>{sickness.note || 'Rest up. Tap to mark it over.'}</Text>
      </View>
    </Pressable>
  )

  const heat = (
    <Animated.View entering={enter.item()} style={[cardStyle, { gap: theme.space.lg, padding: theme.space.xl }]}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text accessibilityRole="header" style={display(30)}>What you've trained</Text>
          {!!sets?.length && <Text style={{ fontSize: 15, fontWeight: '700', color: theme.color.accent }}>{sets.length} {sets.length === 1 ? 'set' : 'sets'}</Text>}
        </View>
        <Segmented label="Window" value={win} onChange={setWin} options={WINDOWS} />
      </View>
      {loaded ? (
        <Animated.View entering={enter.fade}>
          <BodyMap mode="heat" levels={levels} injured={hurt} sick={!!sickness} scale={wide ? 1.15 : 0.85} />
        </Animated.View>
      ) : (
        <View style={{ height: 400 * (wide ? 1 : 0.85), alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.color.muted, fontSize: 17 }}>Reading your log…</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md, justifyContent: 'center' }}>
        {(win === 'recent' ? ['Rested', '1–3 sets', '4–8 sets', '9+'] : LEGEND).map((l, i) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: i ? hatch(i as 1 | 2 | 3) : theme.color.surface, borderWidth: i ? 0 : 1, borderColor: theme.color.outline }} />
            <Text style={{ fontSize: 14, color: theme.color.muted }}>{l}</Text>
          </View>
        ))}
        {hurt.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 4, borderWidth: 2, borderColor: theme.color.red }} />
            <Text style={{ fontSize: 14, color: theme.color.red }}>Injured</Text>
          </View>
        )}
        {sickness && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: theme.color.sickSoft, borderWidth: 1.5, borderColor: theme.color.sick }} />
            <Text style={{ fontSize: 14, color: theme.color.sickText }}>Sick</Text>
          </View>
        )}
      </View>
    </Animated.View>
  )

  const week = (recent ?? []).length
  const side = (
    <View style={{ gap: theme.space.lg }}>
      {next && next.date !== today && (
        <Row onPress={() => router.push('/calendar')} style={[cardStyle, { padding: theme.space.lg }]}>
          <Text style={{ fontSize: 14, fontWeight: '600', color: theme.color.muted }}>Next planned</Text>
          <Text style={{ fontSize: 20, fontWeight: '700' }}>{next.workoutName} · {new Date(next.date + 'T00:00').toLocaleDateString(undefined, { weekday: 'long' })}{next.time ? ` ${next.time}` : ''}</Text>
        </Row>
      )}
      <View style={cardStyle}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text accessibilityRole="header" style={display(24)}>This week</Text>
          {week > 0 && <Text style={{ fontSize: 15, fontWeight: '700', color: theme.color.accent }}>{week} {week === 1 ? 'workout' : 'workouts'}</Text>}
        </View>
        {recent?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>Nothing logged yet this week.</Text>}
        {[...(recent ?? [])].reverse().map(r => (
          <Row key={r._id} onPress={() => (r.type === 'run' ? router.push('/runs') : r.type === 'climb' ? router.push('/climbs') : router.push({ pathname: '/session/[id]', params: { id: r._id } }))} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingHorizontal: theme.space.xs }}>
            <Tick size={18} />
            <Text style={{ fontSize: 18, fontWeight: '600', flex: 1 }}>{r.workoutName}</Text>
            <Text style={{ fontSize: 15, color: theme.color.muted }}>{new Date(r.startedAt).toLocaleDateString(undefined, { weekday: 'short' })}</Text>
          </Row>
        ))}
      </View>
      <View style={cardStyle}>
        <Text accessibilityRole="header" style={display(24)}>Goals</Text>
        {goals?.map(g => <GoalLine key={g._id} goal={g} />)}
        <Button kind={goals?.length === 0 ? 'next' : 'ghost'} label={goals?.length ? 'Edit goals' : 'Set a goal'} onPress={() => router.push('/goals')} style={{ alignSelf: 'flex-start' }} />
      </View>
      <Row onPress={() => router.push('/injuries')} style={[cardStyle, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: theme.space.lg }]}>
        <Text style={{ fontSize: 17, fontWeight: '600', color: hurt.length ? theme.color.red : theme.color.text, flexShrink: 1 }}>
          {current.length ? [hurt.length && `${hurt.length} ${hurt.length === 1 ? 'injury' : 'injuries'} healing`, sickness && 'Off sick'].filter(Boolean).join(' · ') : 'Injuries & sickness'}
        </Text>
        <Feather name="chevron-right" size={20} color={theme.color.muted} />
      </Row>
    </View>
  )

  return (
    <Screen title={new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' })}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.xl, alignItems: 'flex-start' }}>
          <View style={{ flex: 3, minWidth: 0, gap: theme.space.xl }}>{start}{sickBanner}{heat}</View>
          <View style={{ flex: 2, minWidth: 0, gap: theme.space.lg }}>{side}</View>
        </View>
      ) : (
        <>{start}{sickBanner}{heat}{side}</>
      )}
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Start a workout">
        {workouts?.length === 0 && <Text style={{ color: theme.color.muted }}>No workouts yet. Build one in the Workouts tab.</Text>}
        {(workouts ?? []).map(w => (
          <Pressable key={w._id} accessibilityRole="button" onPress={() => { setChoosing(false); router.push({ pathname: '/session/coach', params: { workoutId: w._id } }) }}
            style={({ pressed }) => ({ paddingVertical: theme.space.md, paddingHorizontal: theme.space.sm, minHeight: 56, borderBottomWidth: 1, borderColor: theme.color.line, backgroundColor: pressed ? theme.color.soft : 'transparent' })}>
            <Text style={{ fontSize: 19, fontWeight: '700' }}>{w.name}</Text>
            <Text style={{ color: theme.color.muted, fontSize: 15 }}>{w.blocks.length} {w.blocks.length === 1 ? 'block' : 'blocks'}</Text>
          </Pressable>
        ))}
      </Sheet>
    </Screen>
  )
}
