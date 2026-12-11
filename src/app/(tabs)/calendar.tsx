import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Tick } from '@/components/ui/Hatch'
import { Row } from '@/components/ui/Row'
import { Screen } from '@/components/ui/Screen'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { dayKey, monthGrid, planStatus } from '@/lib/calendar'
import { useLayout } from '@/layout'
import { theme } from '@/theme'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }

/** Past sessions and planned workouts on a month of graph paper. Tap a day to see it, plan on it or start it. */
export default function Calendar() {
  const { wide } = useLayout()
  const today = dayKey(new Date())
  const [month, setMonth] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [selected, setSelected] = useState(today)
  const [planning, setPlanning] = useState(false)
  const [time, setTime] = useState('')
  const weeks = useMemo(() => monthGrid(month.y, month.m), [month])
  const from = weeks[0][0].key
  const to = weeks.at(-1)!.at(-1)!.key
  const plans = useQuery(api.plans.inRange, { from, to })
  const sessions = useQuery(api.sessions.inRange, { from: parseKey(from).getTime(), to: parseKey(to).getTime() + 86_400_000 - 1 })
  const workouts = useQuery(api.workouts.list, planning ? {} : 'skip')
  const create = useMutation(api.plans.create)
  const remove = useMutation(api.plans.remove)

  const days = useMemo(() => (sessions ?? []).map(s => ({ ...s, day: dayKey(new Date(s.startedAt)) })), [sessions])
  const byDay = (k: string) => ({
    sessions: days.filter(s => s.day === k),
    plans: (plans ?? []).filter(p => p.date === k).map(p => ({ ...p, status: planStatus(p, days, today) })),
  })
  const shift = (d: number) => setMonth(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }))
  const title = new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const grid = (
    <View style={{ gap: theme.space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Button kind="secondary" label="‹" accessibilityLabel="Previous month" onPress={() => shift(-1)} />
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '700' }}>{title}</Text>
        <Button kind="secondary" label="›" accessibilityLabel="Next month" onPress={() => shift(1)} />
      </View>
      <View style={{ borderWidth: theme.rule, borderColor: theme.color.line }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: theme.rule, borderColor: theme.color.line }}>
          {WEEKDAYS.map(d => <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 14, fontWeight: '600', paddingVertical: 4 }}>{wide ? d : d[0]}</Text>)}
        </View>
        {weeks.map((w, wi) => (
          <View key={wi} style={{ flexDirection: 'row', borderTopWidth: wi ? theme.rule / 2 : 0, borderColor: theme.color.line }}>
            {w.map((c, ci) => {
              const { sessions: s, plans: p } = byDay(c.key)
              const isSel = c.key === selected
              return (
                <Row key={c.key} label={`${c.key}: ${s.length} done, ${p.length} planned`} onPress={() => setSelected(c.key)}
                  style={{ flex: 1, minHeight: wide ? 96 : 60, justifyContent: 'flex-start', padding: 4, gap: 2, borderLeftWidth: ci ? theme.rule / 2 : 0, borderColor: theme.color.line, opacity: c.inMonth ? 1 : 0.45, ...(isSel && { borderWidth: 2.5, borderColor: theme.color.line }) }}>
                  <Text style={{ fontSize: 15, fontWeight: c.key === today ? '700' : '500', alignSelf: 'flex-start', paddingHorizontal: 3, backgroundColor: c.key === today ? theme.color.highlight : 'transparent' }}>{c.day}</Text>
                  {s.map(x => wide
                    ? <Text key={x._id} numberOfLines={1} style={{ fontSize: 12, backgroundColor: theme.color.text, color: theme.color.accentText, paddingHorizontal: 3 }}>{x.workoutName}</Text>
                    : <View key={x._id} style={{ height: 6, backgroundColor: theme.color.text }} />)}
                  {p.filter(x => x.status !== 'done').map(x => wide
                    ? <Text key={x._id} numberOfLines={1} style={{ fontSize: 12, color: x.status === 'missed' ? theme.color.red : theme.color.text, textDecorationLine: x.status === 'missed' ? 'line-through' : 'none' }}>[{x.workoutName}]</Text>
                    : <View key={x._id} style={{ height: 6, borderWidth: 1.5, borderColor: x.status === 'missed' ? theme.color.red : theme.color.text }} />)}
                </Row>
              )
            })}
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 14, color: theme.color.muted }}>Solid: done. Bracketed: planned. Red: missed.</Text>
    </View>
  )

  const sel = byDay(selected)
  const canStart = selected >= today
  const panel = (
    <View style={{ gap: theme.space.md, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
      <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>
        {parseKey(selected).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      </Text>
      {sel.sessions.length + sel.plans.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>Nothing logged or planned.</Text>}
      {sel.sessions.map(s => (
        <Row key={s._id} onPress={() => (s.type === 'run' ? router.push('/runs') : s.type === 'climb' ? router.push('/climbs') : router.push({ pathname: '/session/[id]', params: { id: s._id } }))} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          <Tick size={20} />
          <Text style={{ fontSize: 18, fontWeight: '600', flex: 1 }}>{s.workoutName}</Text>
          <Text style={{ fontSize: 15, color: theme.color.muted }}>{new Date(s.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>
        </Row>
      ))}
      {sel.plans.map(p => (
        <View key={p._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56 }}>
          <Text style={{ fontSize: 18, fontWeight: '600', flex: 1, color: p.status === 'missed' ? theme.color.red : theme.color.text }}>
            [{p.workoutName}]{p.time ? ` ${p.time}` : ''}{p.status === 'done' ? ' · done' : p.status === 'missed' ? ' · missed' : ''}
          </Text>
          {p.status === 'planned' && selected === today && (
            <Button label="Start" onPress={() => router.push({ pathname: '/session/coach', params: { workoutId: p.workoutId } })} />
          )}
          <Button kind="ghost" label="Remove" onPress={() => void remove({ id: p._id as Id<'plans'> })} />
        </View>
      ))}
      {canStart && <Button kind={sel.plans.length ? 'secondary' : 'next'} size="lg" label="Plan a workout" onPress={() => setPlanning(true)} />}
    </View>
  )

  return (
    <Screen title="Calendar">
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.xl, alignItems: 'flex-start' }}>
          <View style={{ flex: 3 }}>{grid}</View>
          <View style={{ flex: 2 }}>{panel}</View>
        </View>
      ) : <>{grid}{panel}</>}
      <Sheet open={planning} onClose={() => setPlanning(false)} title={`Plan for ${parseKey(selected).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`}>
        <Field label="Time (optional)" value={time} onChangeText={setTime} placeholder="07:30" keyboardType="numbers-and-punctuation" />
        {workouts?.length === 0 && <Text style={{ color: theme.color.muted, fontSize: 17, marginTop: theme.space.md }}>No workouts yet. Build one in Workouts.</Text>}
        {(workouts ?? []).map(w => (
          <Row key={w._id} onPress={() => {
            void create({ date: selected, workoutId: w._id, time: /^\d{1,2}:\d{2}$/.test(time.trim()) ? time.trim() : undefined })
            setPlanning(false); setTime('')
          }} style={{ borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, paddingHorizontal: theme.space.sm }}>
            <Text style={{ fontSize: 19, fontWeight: '600' }}>{w.name}</Text>
          </Row>
        ))}
      </Sheet>
    </Screen>
  )
}
