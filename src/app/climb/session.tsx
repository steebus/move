import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useKeepAwake } from 'expo-keep-awake'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { COLOURS, isHard, summary } from '@/lib/climb'
import { clock } from '@/lib/run'
import { haptic } from '@/platform'
import { display, theme } from '@/theme'

const Swatch = ({ hex, size = 18 }: { hex: string; size?: number }) => (
  <View style={{ width: size, height: size, backgroundColor: hex, borderWidth: 1.5, borderColor: theme.color.line }} />
)

/** A big tally button: what it adds, and how many so far this session. */
function Tally({ label, count, onPress, hex, strong }: { label: string; count: number; onPress: () => void; hex?: string; strong?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}, ${count} so far`} onPress={onPress}
      style={({ pressed }) => ({ flex: 1, minHeight: 72, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.sm, paddingHorizontal: theme.space.md, borderWidth: theme.rule, borderColor: theme.color.line, backgroundColor: pressed ? theme.color.soft : strong ? theme.color.shade : 'transparent' })}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, flexShrink: 1 }}>
        {hex && <Swatch hex={hex} />}
        <Text style={{ fontSize: 19, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
      </View>
      <Text style={{ fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{count}</Text>
    </Pressable>
  )
}

/** Logged at the wall, in session order: warm-up tops, then first and repeat tops on green and up, then circuit laps. */
export default function ClimbSession() {
  useKeepAwake()
  const active = useQuery(api.climbs.active, {})
  const start = useMutation(api.climbs.start)
  // Optimistic: the count changes on the tap; the server's answer replaces it a moment later.
  const addTop = useMutation(api.climbs.addTop).withOptimisticUpdate((store, { colour, first }) => {
    const a = store.getQuery(api.climbs.active, {})
    if (a) store.setQuery(api.climbs.active, {}, { ...a, problems: [...a.problems, { grade: colour, first: !!first && isHard(colour) }] })
  })
  const undo = useMutation(api.climbs.undoTop).withOptimisticUpdate(store => {
    const a = store.getQuery(api.climbs.active, {})
    if (a) store.setQuery(api.climbs.active, {}, { ...a, problems: a.problems.slice(0, -1) })
  })
  const lap = useMutation(api.climbs.addLap).withOptimisticUpdate((store, { delta }) => {
    const a = store.getQuery(api.climbs.active, {})
    if (a) store.setQuery(api.climbs.active, {}, { ...a, laps: Math.max(0, a.laps + delta) })
  })
  const finish = useMutation(api.climbs.finish)
  const [place, setPlace] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  if (active === undefined) return <Screen title="Climbing"><Text style={{ fontSize: 17, color: theme.color.muted }}>Opening…</Text></Screen>
  if (active === null) {
    return (
      <Screen title="Climbing" edges={['bottom']}>
        <Field label="Where (optional)" value={place} onChangeText={setPlace} placeholder="Gym" />
        <Button size="xl" label="Start climbing" onPress={() => void start({ startedAt: Date.now(), place: place.trim() || undefined })} />
      </Screen>
    )
  }

  const id = active._id
  const s = summary(active.problems, active.laps)
  const count = (colour: string, first?: boolean) => active.problems.filter(p => p.grade === colour && (first === undefined || !!p.first === first)).length
  const top = (colour: string, first?: boolean) => { haptic(first ? 'success' : 'light'); void addTop({ id, colour, first }) }
  const last = active.problems.at(-1)
  const lastLabel = last && `${COLOURS.find(c => c.key === last.grade)?.label ?? last.grade}${isHard(last.grade) ? (last.first ? ' first top' : ' repeat') : ''}`

  return (
    <Screen title={active.place ? `Climbing · ${active.place}` : 'Climbing'} edges={['bottom']}>
      <View style={{ flexDirection: 'row', borderWidth: theme.rule, borderColor: theme.color.line }}>
        {[[clock((now - active.startedAt) / 1000), 'time'], [s.tops, 'tops'], [s.firsts, 'first tops'], [s.laps, 'laps']].map(([v, l], i) => (
          <View key={l} style={{ flex: 1, padding: theme.space.sm, borderLeftWidth: i ? theme.rule : 0, borderColor: theme.color.line }}>
            <Text style={{ fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{v}</Text>
            <Text style={{ fontSize: 14 }}>{l}</Text>
          </View>
        ))}
      </View>

      <Text accessibilityRole="header" style={display(26)}>Warm-up</Text>
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        {COLOURS.filter(c => !isHard(c.key)).map(c => <Tally key={c.key} label={c.label} hex={c.hex} count={count(c.key)} onPress={() => top(c.key)} />)}
      </View>

      <Text accessibilityRole="header" style={display(26)}>Boulders</Text>
      {COLOURS.filter(c => isHard(c.key)).map(c => (
        <View key={c.key} style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <Tally label={`${c.label} first top`} hex={c.hex} strong count={count(c.key, true)} onPress={() => top(c.key, true)} />
          <Tally label="Repeat" count={count(c.key, false)} onPress={() => top(c.key, false)} />
        </View>
      ))}

      <Text accessibilityRole="header" style={display(26)}>Circuit wall</Text>
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Tally label="+ Lap" count={active.laps} onPress={() => { haptic('light'); void lap({ id, delta: 1 }) }} />
        <Button kind="secondary" label="− Lap" disabled={!active.laps} onPress={() => void lap({ id, delta: -1 })} />
      </View>

      {last && <Button kind="ghost" label={`Undo last top (${lastLabel})`} onPress={() => void undo({ id })} />}
      <Button size="lg" label="Finish session" onPress={async () => { await finish({ id, endedAt: Date.now() }); router.replace('/climbs') }} />
    </Screen>
  )
}
