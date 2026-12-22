import { Feather } from '@expo/vector-icons'
import { useMutation, useQuery } from 'convex/react'
import { go } from '@/components/ui/Wipe'
import type { ActivityKind } from '@/lib/activity'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { ActivitySheet, type SheetAction } from '@/components/activity/ActivitySheet'
import { Button } from '@/components/ui/Button'
import { WhenField } from '@/components/ui/WhenField'
import { Field } from '@/components/ui/Field'
import { Tick } from '@/components/ui/Hatch'
import { Row } from '@/components/ui/Row'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { Segmented } from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import { Text } from '@/components/ui/Text'
import { dayKey, monthGrid, planStatus, sickOn } from '@/lib/calendar'
import { useLayout } from '@/layout'
import { display, theme } from '@/theme'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const parseKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
const openSession = (s: { _id: string; kind?: ActivityKind }) =>
  go({ pathname: '/session/[id]', params: { id: s._id } }, s.kind)

/** Sessions, plans and sick days on a month. Tap a day to see it, plan it, or log what you did. */
export default function Calendar() {
  const { wide } = useLayout()
  const today = dayKey(new Date())
  const [month, setMonth] = useState(() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() } })
  const [selected, setSelected] = useState(today)
  const [sheet, setSheet] = useState<null | 'plan' | 'log'>(null)
  const [time, setTime] = useState('')
  const [minutes, setMinutes] = useState('45')
  const [detail, setDetail] = useState<'done' | 'sets'>('done')
  const weeks = useMemo(() => monthGrid(month.y, month.m), [month])
  const from = weeks[0][0].key
  const to = weeks.at(-1)!.at(-1)!.key
  const plans = useQuery(api.plans.inRange, { from, to })
  const sessions = useQuery(api.sessions.inRange, { from: parseKey(from).getTime(), to: parseKey(to).getTime() + 86_400_000 - 1 })
  const injuries = useQuery(api.injuries.list, {})
  const create = useMutation(api.plans.create)
  const remove = useMutation(api.plans.remove)
  const logPast = useMutation(api.sessions.logPast)
  const logClimb = useMutation(api.climbs.logPast)
  const removeSession = useMutation(api.sessions.remove)
  const removeClimb = useMutation(api.climbs.remove)
  const { toast, show } = useToast()

  const days = useMemo(() => (sessions ?? []).map(s => ({ ...s, day: dayKey(new Date(s.startedAt)) })), [sessions])
  const byDay = (k: string) => ({
    sessions: days.filter(s => s.day === k),
    plans: (plans ?? []).filter(p => p.date === k).map(p => ({ ...p, status: planStatus(p, days, today) })),
    sick: sickOn(injuries ?? [], k, today),
  })
  const shift = (d: number) => setMonth(({ y, m }) => ({ y: m + d < 0 ? y - 1 : m + d > 11 ? y + 1 : y, m: (m + d + 12) % 12 }))
  const title = new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })

  const grid = (
    <View style={[cardStyle, { padding: wide ? theme.space.lg : theme.space.md, gap: theme.space.md }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
        <Text accessibilityRole="header" style={[display(28), { flex: 1, paddingLeft: theme.space.xs }]}>{title}</Text>
        <NavArrow dir="left" onPress={() => shift(-1)} />
        <NavArrow dir="right" onPress={() => shift(1)} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map(d => <Text key={d} style={{ flex: 1, textAlign: 'center', fontSize: 13, fontWeight: '700', color: theme.color.muted }}>{wide ? d : d[0]}</Text>)}
      </View>
      <View style={{ gap: 4 }}>
        {weeks.map((w, wi) => (
          <View key={wi} style={{ flexDirection: 'row', gap: 4 }}>
            {w.map(c => {
              const { sessions: s, plans: p, sick } = byDay(c.key)
              const isSel = c.key === selected
              const isToday = c.key === today
              const open = p.filter(x => x.status !== 'done')
              return (
                <Pressable key={c.key} accessibilityRole="button" accessibilityState={{ selected: isSel }}
                  accessibilityLabel={`${parseKey(c.key).toDateString()}: ${s.length} done, ${open.length} planned${sick ? ', sick' : ''}`}
                  onPress={() => setSelected(c.key)}
                  style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) => ({
                    flex: 1, minWidth: 0, minHeight: wide ? 100 : 56, padding: wide ? 6 : 4, gap: 3, borderRadius: theme.radius.sm,
                    backgroundColor: sick ? theme.color.sickSoft : pressed ? theme.color.soft : hovered ? theme.color.shade : 'transparent',
                    borderWidth: 2, borderColor: isSel ? theme.color.accent : 'transparent', opacity: c.inMonth ? 1 : 0.4,
                  }) as never}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: wide ? 'space-between' : 'center' }}>
                    <View style={{ minWidth: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? theme.color.accent : 'transparent' }}>
                      <Text style={{ fontSize: 14, fontWeight: isToday ? '700' : '600', color: isToday ? theme.color.accentText : theme.color.text, fontVariant: ['tabular-nums'] }}>{c.day}</Text>
                    </View>
                    {sick && (wide ? <Text style={{ fontSize: 11, fontWeight: '700', color: theme.color.sick }}>SICK</Text> : <Feather name="thermometer" size={11} color={theme.color.sick} style={{ position: 'absolute', top: -2, right: -2 }} />)}
                  </View>
                  {wide ? <>
                    {s.slice(0, 2).map(x => <Text key={x._id} numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', backgroundColor: theme.color.accent, color: theme.color.accentText, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>{x.workoutName}</Text>)}
                    {open.slice(0, 2).map(x => <Text key={x._id} numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: x.status === 'missed' ? theme.color.red : theme.color.accent, backgroundColor: x.status === 'missed' ? 'transparent' : theme.color.soft, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, textDecorationLine: x.status === 'missed' ? 'line-through' : 'none' }}>{x.workoutName}</Text>)}
                    {s.length + open.length > 4 && <Text style={{ fontSize: 11, color: theme.color.muted }}>+{s.length + open.length - 4} more</Text>}
                  </> : (
                    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 3, flexWrap: 'wrap' }}>
                      {s.map(x => <View key={x._id} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: theme.color.accent }} />)}
                      {open.map(x => <View key={x._id} style={{ width: 7, height: 7, borderRadius: 4, borderWidth: 1.5, borderColor: x.status === 'missed' ? theme.color.red : theme.color.accent }} />)}
                    </View>
                  )}
                </Pressable>
              )
            })}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.space.lg, rowGap: theme.space.xs, paddingHorizontal: theme.space.xs }}>
        <Key swatch={{ backgroundColor: theme.color.accent }} label="Done" />
        <Key swatch={{ borderWidth: 1.5, borderColor: theme.color.accent }} label="Planned" />
        <Key swatch={{ borderWidth: 1.5, borderColor: theme.color.red }} label="Missed" />
        <Key swatch={{ backgroundColor: theme.color.sickSoft, borderWidth: 1.5, borderColor: theme.color.sick }} label="Sick" />
      </View>
    </View>
  )

  const sel = byDay(selected)
  const isPast = selected <= today
  const canPlan = selected >= today
  const panel = (
    <View style={[cardStyle, { gap: theme.space.md }]}>
      <Text accessibilityRole="header" style={display(30)}>
        {parseKey(selected).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
      </Text>
      {sel.sick && (
        <Pressable accessibilityRole="button" onPress={() => go({ pathname: '/injury/edit', params: { id: sel.sick!._id } })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, backgroundColor: theme.color.sickSoft, borderRadius: theme.radius.sm, padding: theme.space.md }}>
          <Feather name="thermometer" size={20} color={theme.color.sick} />
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700', color: theme.color.sickText }}>Sick{sel.sick.resolvedOn ? '' : ' · ongoing'}</Text>
            {!!sel.sick.note && <Text style={{ color: theme.color.sickText }}>{sel.sick.note}</Text>}
          </View>
        </Pressable>
      )}
      {sel.sessions.length + sel.plans.length === 0 && !sel.sick && (
        <Text style={{ fontSize: 17, color: theme.color.muted }}>{isPast ? 'Nothing logged on this day.' : 'Nothing planned yet.'}</Text>
      )}
      {sel.sessions.map(s => (
        <Row key={s._id} onPress={() => openSession(s)} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, paddingHorizontal: theme.space.sm }}>
          <Tick size={22} />
          <Text style={{ fontSize: 18, fontWeight: '600', flex: 1 }}>{s.workoutName}</Text>
          <Text style={{ fontSize: 15, color: theme.color.muted }}>{new Date(s.startedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</Text>
        </Row>
      ))}
      {sel.plans.map(p => (
        <View key={p._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${p.workoutName}`} disabled={!p.editable}
            onPress={() => go({ pathname: '/workout/edit', params: { id: p.workoutId } })}
            style={({ pressed }) => ({ flex: 1, minHeight: 56, justifyContent: 'center', paddingLeft: theme.space.sm, borderRadius: theme.radius.sm, backgroundColor: pressed ? theme.color.soft : 'transparent' })}>
            <Text style={{ fontSize: 18, fontWeight: '600', color: p.status === 'missed' ? theme.color.red : theme.color.text, textDecorationLine: p.status === 'missed' ? 'line-through' : 'none' }}>{p.workoutName}</Text>
            <Text style={{ fontSize: 14, color: theme.color.muted }}>{p.status === 'done' ? 'Planned · done' : p.status === 'missed' ? 'Planned · missed' : `Planned${p.time ? ` for ${p.time}` : ''}`}{p.oneOff ? ' · one-off' : ''}</Text>
          </Pressable>
          {p.status === 'planned' && selected === today && (
            <Button label="Start" onPress={() => go(p.type === 'climb' ? '/climb/session' : { pathname: '/session/coach', params: { workoutId: p.workoutId } })} />
          )}
          <Button kind="ghost" label="Remove" onPress={async () => {
            await remove({ id: p._id as Id<'plans'> })
            show(`Removed ${p.workoutName}`, () => void create({ date: p.date, workoutId: p.workoutId, type: p.type, time: p.time }))
          }} />
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm, marginTop: theme.space.xs }}>
        {isPast && <Button label="Log activity" onPress={() => setSheet('log')} style={{ flexGrow: 1 }} />}
        {canPlan && <Button kind={isPast ? 'secondary' : 'primary'} label="Plan activity" onPress={() => setSheet('plan')} style={{ flexGrow: 1 }} />}
        {isPast && !sel.sick && <Button kind="secondary" label="Log sickness" onPress={() => go({ pathname: '/injury/edit', params: { kind: 'sickness', date: selected } })} style={{ flexGrow: 1 }} />}
      </View>
    </View>
  )

  // Logged at the typed time, else midday, so it lands on the right day in every timezone.
  const startAt = () => {
    const [h, m] = /^\d{1,2}:\d{2}$/.test(time.trim()) ? time.trim().split(':').map(Number) : [12, 0]
    const at = parseKey(selected); at.setHours(h, m)
    return at.getTime()
  }
  const planTime = () => (/^\d{1,2}:\d{2}$/.test(time.trim()) ? time.trim() : undefined)
  const pick = async (workoutId: Id<'workouts'>, name: string) => {
    if (sheet === 'plan') {
      const id = await create({ date: selected, workoutId, time: planTime() })
      show(`Planned ${name} for ${short}`, () => void remove({ id }))
    } else {
      const id = await logPast({ workoutId, startedAt: startAt(), durationMin: Math.max(1, Number(minutes) || 45) })
      if (detail === 'sets') go({ pathname: '/session/[id]', params: { id } })
      else show(`Logged ${name} on ${short}`, () => void removeSession({ id }))
    }
    setSheet(null); setTime('')
  }
  const short = parseKey(selected).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })

  return (
    <Screen title="Calendar" overlay={toast}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.xl, alignItems: 'flex-start' }}>
          <View style={{ flex: 5, minWidth: 0 }}>{grid}</View>
          <View style={{ flex: 3, minWidth: 0 }}>{panel}</View>
        </View>
      ) : <>{grid}{panel}</>}
      <ActivitySheet open={!!sheet} onClose={() => setSheet(null)} title={sheet === 'log' ? `Log ${short}` : `Plan ${short}`}
        listTitle={sheet === 'log' ? 'Log one of yours, as written' : 'Plan one of yours'} pickIcon={sheet === 'log' ? 'chevron-right' : 'plus'}
        onPickWorkout={w => void pick(w._id, w.name)}
        header={k => (
          <View style={{ gap: theme.space.md, marginBottom: theme.space.md }}>
            {sheet === 'log' && k !== 'run' && <>
              <Segmented label="How much detail" value={detail} onChange={setDetail} options={[['done', 'Just mark it done'], ['sets', 'Enter my sets']]} />
              <Text style={{ fontSize: 14, color: theme.color.muted }}>
                {detail === 'done' ? 'Logs it as written, so it counts on the calendar and the body map.' : 'Logs it as written, then opens it so you can correct each set.'}
              </Text>
            </>}
            {!(sheet === 'log' && k === 'run') && (
              <View style={{ flexDirection: 'row', gap: theme.space.md }}>
                <View style={{ flex: 1 }}><WhenField label={sheet === 'log' ? 'Start time (optional)' : 'Time (optional)'} mode="time" value={time} onChange={setTime} optional /></View>
                {sheet === 'log' && <View style={{ flex: 1 }}><Field label="Minutes" value={minutes} onChangeText={setMinutes} keyboardType="number-pad" /></View>}
              </View>
            )}
          </View>
        )}
        actions={k => sheet !== 'log' ? [...(k === 'climb'
          ? [{ label: 'Plan a climbing session', hint: 'A session at the wall, no set workout', icon: 'plus', onPress: async () => {
              const id = await create({ date: selected, type: 'climb', time: planTime() })
              setSheet(null); setTime('')
              show(`Planned climbing for ${short}`, () => void remove({ id }))
            } } satisfies SheetAction]
          : []), { label: 'Make a new one', hint: 'Build it for this day; save it for later if you like', icon: 'edit-3', onPress: () => {
            go({ pathname: '/workout/edit', params: { kind: k, planDate: selected, ...(planTime() && { planTime: planTime() }) } })
            setTime('')
          } }] : k === 'run'
          ? [{ label: 'Log a run on this day', hint: 'Distance, time, how it felt', icon: 'check', onPress: () => go({ pathname: '/run/log', params: { startedAt: String(startAt()) } }) }]
          : k === 'climb'
            ? [{ label: 'Log a climbing session', hint: 'Counts the day; tops are logged live at the wall', icon: 'check', onPress: async () => {
                const id = await logClimb({ startedAt: startAt(), durationMin: Math.max(1, Number(minutes) || 90) })
                setTime('')
                show(`Logged climbing on ${short}`, () => void removeClimb({ id }))
              } }]
            : []} />
    </Screen>
  )
}

function NavArrow({ dir, onPress }: { dir: 'left' | 'right'; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={dir === 'left' ? 'Previous month' : 'Next month'} onPress={onPress}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.soft : theme.color.shade })}>
      <Feather name={`chevron-${dir}`} size={22} color={theme.color.text} />
    </Pressable>
  )
}

function Key({ swatch, label }: { swatch: object; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={[{ width: 10, height: 10, borderRadius: 5 }, swatch]} />
      <Text style={{ fontSize: 13, color: theme.color.muted }}>{label}</Text>
    </View>
  )
}
