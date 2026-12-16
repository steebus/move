import { useMutation } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { WhenField } from '@/components/ui/WhenField'
import { Field, Label } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { dayKey } from '@/lib/calendar'
import { FEELING } from '@/lib/format'
import { clock, pace, parseClock } from '@/lib/run'
import { theme } from '@/theme'

/** Distance, time and how it felt. Opened from the interval timer, the time is filled in. */
export default function LogRun() {
  const params = useLocalSearchParams<{ durationSec?: string; startedAt?: string }>()
  const log = useMutation(api.runs.log)
  const startedAt = params.startedAt ? Number(params.startedAt) : undefined
  const [date, setDate] = useState(dayKey(startedAt ? new Date(startedAt) : new Date()))
  const [km, setKm] = useState('')
  const [time, setTime] = useState(params.durationSec ? clock(Number(params.durationSec)) : '')
  const [feeling, setFeeling] = useState<number>()
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  const meters = Number(km.replace(',', '.')) * 1000
  const sec = parseClock(time)
  const day = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00`) : null
  const valid = meters > 0 && !!sec && !!day
  const save = async () => {
    if (!valid) return
    setSaving(true)
    // Same day as the timer run keeps its real start; otherwise noon on the chosen day.
    const at = startedAt && dayKey(new Date(startedAt)) === date ? startedAt : day!.getTime()
    await log({ startedAt: at, distanceM: meters, durationSec: sec!, feeling, note: note.trim() || undefined })
    router.replace('/runs')
  }

  return (
    <Screen title="Log a run" edges={['bottom']}>
      <View style={{ flexDirection: 'row', gap: theme.space.md }}>
        <View style={{ flex: 1 }}><Field label="Distance (km)" value={km} onChangeText={setKm} keyboardType="decimal-pad" placeholder="5" autoFocus={!km} /></View>
        <View style={{ flex: 1 }}><Field label="Time (mm:ss)" value={time} onChangeText={setTime} keyboardType="numbers-and-punctuation" placeholder="27:30" /></View>
      </View>
      <Text style={{ fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
        {valid ? `${pace(meters, sec!)} /km` : 'Pace shows here'}
      </Text>
      <WhenField label="Day" mode="date" value={date} onChange={setDate} />
      <View style={{ gap: theme.space.sm }}>
        <Label>How it felt</Label>
        <View style={{ flexDirection: 'row' }}>
          {[1, 2, 3, 4, 5].map(n => <Chip key={n} label={FEELING[n]} selected={feeling === n} onPress={() => setFeeling(feeling === n ? undefined : n)} />)}
        </View>
      </View>
      <Field label="Notes" value={note} onChangeText={setNote} placeholder="Route, weather, legs" />
      <Button size="lg" label="Save run" disabled={!valid || saving} onPress={() => void save()} />
    </Screen>
  )
}
