import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Doc, Id } from '../../../convex/_generated/dataModel'
import { FEELING } from '@/lib/format'
import { atLocal, dayKey } from '@/lib/calendar'
import { COLOURS, isHard, summary } from '@/lib/climb'
import { clock, pace, parseClock } from '@/lib/run'
import { LoggedSets } from '@/components/coach/LoggedSets'
import { Highlights } from '@/components/session/Highlights'
import { LoadBars } from '@/components/session/LoadBars'
import { KeepWorkout } from '@/components/workout/KeepWorkout'
import { CountUp } from '@/components/ui/CountUp'
import { NumberStepper } from '@/components/coach/NumberStepper'
import { Button } from '@/components/ui/Button'
import { WhenField } from '@/components/ui/WhenField'
import { Field, Label } from '@/components/ui/Field'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { display, theme } from '@/theme'

const pad = (n: number) => String(n).padStart(2, '0')
const signed = (n: number) => (n > 0 ? `+${n}` : String(n))
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

/** The when (and, for a run, the what) as editable text, read back from a session. */
const formOf = (s: Doc<'sessions'>) => ({
  day: dayKey(new Date(s.startedAt)),
  time: hhmm(new Date(s.startedAt)),
  min: String(Math.max(1, Math.round(((s.endedAt ?? s.startedAt) - s.startedAt) / 60000))),
  km: s.run ? String(Math.round(s.run.distanceM / 10) / 100) : '',
  runTime: s.run ? clock(s.run.durationSec) : '',
  place: s.climb?.place ?? '',
})

/** Any logged activity: when it was, what was done, how it felt. Everything here can be changed or deleted. */
export default function SessionView() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const sessionId = id as Id<'sessions'>
  const data = useQuery(api.sessions.get, { id: sessionId })
  const stats = useQuery(api.sessions.stats, { id: sessionId })
  const update = useMutation(api.sessions.update)
  const remove = useMutation(api.sessions.remove)
  const changeTops = useMutation(api.climbs.setTopCount)
  const addLap = useMutation(api.climbs.addLap)
  const setPlace = useMutation(api.climbs.setPlace)
  const [note, setNote] = useState('')
  const [form, setForm] = useState<ReturnType<typeof formOf>>()
  const [error, setError] = useState('')
  const [confirm, setConfirm] = useState(false)
  useEffect(() => { if (data) setNote(data.session.note ?? '') }, [data?.session.note])
  useEffect(() => { if (data) setForm(formOf(data.session)) }, [data?.session._id, data?.session.startedAt, data?.session.endedAt, data?.session.run?.distanceM, data?.session.run?.durationSec, data?.session.climb?.place])
  if (data === null) return <Screen title="Not found"><Text>That activity was deleted.</Text></Screen>
  if (data === undefined || !form) return null
  const s = data.session
  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v })
  const was = formOf(s)
  const dirty = JSON.stringify(form) !== JSON.stringify(was)

  const start = atLocal(form.day, form.time)
  const meters = Math.round(Number(form.km.replace(',', '.')) * 1000)
  const runSec = parseClock(form.runTime)
  const valid = !isNaN(start) && (s.type === 'run' ? meters > 0 && !!runSec : Number(form.min) > 0)
  const save = async () => {
    setError('')
    try {
      // Only what changed is sent: moving just the day keeps the exact length, distance and set times.
      const moved = form.day !== was.day || form.time !== was.time
      await update({
        id: sessionId,
        ...(moved && { startedAt: start }),
        ...(s.type === 'run' && (form.km !== was.km || form.runTime !== was.runTime) && { run: { distanceM: meters, durationSec: runSec! } }),
        ...(s.type !== 'run' && form.min !== was.min && { endedAt: start + Number(form.min) * 60_000 }),
      })
      if (s.climb && form.place.trim() !== (s.climb.place ?? '')) await setPlace({ id: sessionId, place: form.place.trim() || undefined })
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }
  const climb = s.climb
  const tops = (grade: string, first: boolean) => climb!.problems.filter(p => p.grade === grade && (!isHard(grade) || !!p.first === first)).length
  // Sent as a change, applied to what's stored: quick taps before the last one comes back still add up.
  const setTops = (grade: string, first: boolean) => (n: number | undefined) =>
    void changeTops({ id: sessionId, colour: grade, first, delta: (n ?? 0) - tops(grade, first) })
  const kind = s.type === 'run' ? 'run' : s.type === 'climb' ? 'climbing session' : 'workout'

  return (
    <Screen title={new Date(s.startedAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })} edges={['bottom']}>
      <Highlights sessionId={sessionId} />
      {stats && (
        <View style={cardStyle}>
          <Text style={{ fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
            <CountUp value={stats.durationMin} style={{ fontSize: 19, fontWeight: '700' }} /> min · {stats.avgDurationMin === undefined ? `first ${kind} logged` : `your ${kind} average ${stats.avgDurationMin} min (${signed(stats.durationMin - stats.avgDurationMin)})`}
          </Text>
          {stats.volume !== undefined && stats.volume > 0 && (
            <Text style={{ fontVariant: ['tabular-nums'] }}>Volume {stats.volume.toLocaleString()} kg{stats.avgVolume ? ` · average ${stats.avgVolume.toLocaleString()} kg` : ''}</Text>
          )}
          {stats.paceSec !== undefined && (
            <Text style={{ fontVariant: ['tabular-nums'] }}>Pace {clock(stats.paceSec)} /km{stats.avgPaceSec !== undefined ? ` · average ${clock(stats.avgPaceSec)} /km` : ''}</Text>
          )}
          {stats.bars.length > 0 && (
            <>
              <Text accessibilityRole="header" style={display(22)}>Load</Text>
              <LoadBars bars={stats.bars} />
              <Text style={{ fontWeight: '700' }}>
                Peak <CountUp value={stats.peak ?? 0} style={{ fontWeight: '700' }} />%{stats.newBests.length ? <Text style={{ color: theme.color.red }}> · new best on {stats.newBests.join(', ')}</Text> : null}
              </Text>
            </>
          )}
        </View>
      )}

      <View style={cardStyle}>
        <View style={{ flexDirection: 'row', gap: theme.space.md }}>
          <View style={{ flex: 3 }}><WhenField label="Day" mode="date" value={form.day} onChange={set('day')} /></View>
          <View style={{ flex: 2 }}><WhenField label="Start" mode="time" value={form.time} onChange={set('time')} /></View>
        </View>
        {s.type === 'run' ? (
          <>
            <View style={{ flexDirection: 'row', gap: theme.space.md }}>
              <View style={{ flex: 1 }}><Field label="Distance (km)" value={form.km} onChangeText={set('km')} keyboardType="decimal-pad" /></View>
              <View style={{ flex: 1 }}><Field label="Time (mm:ss)" value={form.runTime} onChangeText={set('runTime')} keyboardType="numbers-and-punctuation" /></View>
            </View>
            <Text style={{ fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{valid ? `${pace(meters, runSec!)} /km` : '–'}</Text>
          </>
        ) : (
          <Field label="Minutes" value={form.min} onChangeText={set('min')} keyboardType="number-pad" />
        )}
        {climb && <Field label="Where" value={form.place} onChangeText={set('place')} placeholder="Gym" />}
        {error ? <Text style={{ color: theme.color.red }}>{error}</Text> : null}
        {dirty && <Button label="Save changes" disabled={!valid} onPress={() => void save()} />}
      </View>

      <View style={{ gap: theme.space.sm }}>
        <Label>How it felt</Label>
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          {[1, 2, 3, 4, 5].map(f => (
            <Button key={f} kind={s.feeling === f ? 'primary' : 'secondary'} onPress={() => update({ id: sessionId, feeling: f })} accessibilityLabel={`Feeling ${f} of 5`}>
              <Text style={{ fontSize: 22 }}>{FEELING[f]}</Text>
            </Button>
          ))}
        </View>
      </View>
      <Field label="Note" value={note} onChangeText={setNote} onBlur={() => update({ id: sessionId, note })} multiline style={{ minHeight: 70 }} />

      {climb && (
        <View style={cardStyle}>
          <Text accessibilityRole="header" style={display(24)}>Tops · {summary(climb.problems).tops}</Text>
          {COLOURS.map(c => (
            <View key={c.key} style={{ flexDirection: 'row', gap: theme.space.md }}>
              {(isHard(c.key) ? [true, false] : [false]).map(first => (
                <View key={String(first)} style={{ flex: 1 }}>
                  <NumberStepper label={isHard(c.key) ? `${c.label} ${first ? 'first' : 'repeat'}` : c.label} value={tops(c.key, first)} step={1} onChange={setTops(c.key, first)} />
                </View>
              ))}
            </View>
          ))}
          <NumberStepper label="Circuit laps" value={climb.laps ?? 0} step={1} onChange={laps => void addLap({ id: sessionId, delta: (laps ?? 0) - (climb.laps ?? 0) })} />
        </View>
      )}
      {s.type === 'strength' && <View style={cardStyle}><LoggedSets sessionId={sessionId} canAdd /></View>}
      <KeepWorkout id={s.workoutId} />

      <Button kind={confirm ? 'danger' : 'ghost'} label={confirm ? `Tap again to delete this ${kind}` : `Delete ${kind}`} onPress={async () => {
        if (!confirm) return setConfirm(true)
        await remove({ id: sessionId })
        router.back()
      }} />
    </Screen>
  )
}
