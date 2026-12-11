import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useKeepAwake } from 'expo-keep-awake'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Field } from '@/components/ui/Field'
import { Tick } from '@/components/ui/Hatch'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { GRADES, summary } from '@/lib/climb'
import { clock } from '@/lib/run'
import { haptic } from '@/platform'
import { theme } from '@/theme'

/** Logged at the wall: tap a grade to add a problem, count your goes, tick it when you top out. */
export default function ClimbSession() {
  useKeepAwake()
  const active = useQuery(api.climbs.active, {})
  const start = useMutation(api.climbs.start)
  const add = useMutation(api.climbs.addProblem)
  const set = useMutation(api.climbs.setProblem)
  const remove = useMutation(api.climbs.removeProblem)
  const finish = useMutation(api.climbs.finish)
  const [place, setPlace] = useState('')
  const [now, setNow] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  if (active === undefined) return <Screen title="Climbing"><Text style={{ fontSize: 17, color: theme.color.muted }}>Opening…</Text></Screen>
  if (active === null) {
    return (
      <Screen title="Climbing" edges={['bottom']}>
        <Field label="Where (optional)" value={place} onChangeText={setPlace} placeholder="Gym or crag" />
        <Button size="xl" label="Start climbing" onPress={() => void start({ startedAt: Date.now(), place: place.trim() || undefined })} />
      </Screen>
    )
  }

  const s = summary(active.problems)
  const id = active._id
  return (
    <Screen title={active.place ? `Climbing · ${active.place}` : 'Climbing'} edges={['bottom']}>
      <View style={{ flexDirection: 'row', borderWidth: theme.rule, borderColor: theme.color.line }}>
        {[[clock((now - active.startedAt) / 1000), 'time'], [s.sends, 'sends'], [s.attempts, 'goes'], [s.top ?? '–', 'top']].map(([v, l], i) => (
          <View key={l} style={{ flex: 1, padding: theme.space.sm, borderLeftWidth: i ? theme.rule : 0, borderColor: theme.color.line }}>
            <Text style={{ fontSize: 26, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{v}</Text>
            <Text style={{ fontSize: 14 }}>{l}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: theme.space.sm }}>
        <Text style={{ fontSize: 17, fontWeight: '600' }}>Add a problem</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.xs }}>
          {GRADES.map(g => (
            <Pressable key={g} accessibilityRole="button" accessibilityLabel={`Add a ${g} problem`} onPress={() => { haptic('light'); void add({ id, grade: g }) }}
              style={({ pressed }) => ({ minWidth: 64, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderWidth: theme.rule, borderColor: theme.color.line, backgroundColor: pressed ? theme.color.highlight : 'transparent' })}>
              <Text style={{ fontSize: 20, fontWeight: '700' }}>{g}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View>
        {active.problems.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>Tap the grade of the problem you're trying.</Text>}
        {active.problems.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xs, minHeight: 72, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, backgroundColor: i === active.problems.length - 1 && !p.sent ? theme.color.highlight : 'transparent', paddingHorizontal: theme.space.xs }}>
            <Text style={{ fontSize: 26, fontWeight: '700', width: 52 }}>{p.grade}</Text>
            <Button kind="secondary" label="−" accessibilityLabel="One fewer go" disabled={p.attempts <= 1} onPress={() => void set({ id, index: i, attempts: p.attempts - 1, sent: p.sent })} />
            <Text accessibilityLabel={`${p.attempts} ${p.attempts === 1 ? 'go' : 'goes'}`} style={{ fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 36, textAlign: 'center' }}>{p.attempts}</Text>
            <Button kind="secondary" label="+" accessibilityLabel="Another go" onPress={() => void set({ id, index: i, attempts: p.attempts + 1, sent: p.sent })} />
            <View style={{ flex: 1 }} />
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: p.sent }} accessibilityLabel={`${p.grade} sent`}
              onPress={() => { if (!p.sent) haptic('success'); void set({ id, index: i, attempts: p.attempts, sent: !p.sent }) }}
              style={{ minWidth: 80, minHeight: 56, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', borderWidth: theme.rule, borderColor: theme.color.line, backgroundColor: p.sent ? theme.color.text : 'transparent' }}>
              {p.sent && <Tick size={18} color={theme.color.accentText} />}
              <Text style={{ fontSize: 18, fontWeight: '700', color: p.sent ? theme.color.accentText : theme.color.text }}>{p.sent ? (p.attempts === 1 ? 'Flash' : 'Sent') : 'Sent?'}</Text>
            </Pressable>
            <Button kind="ghost" label="✕" accessibilityLabel={`Remove ${p.grade}`} onPress={() => void remove({ id, index: i })} />
          </View>
        ))}
      </View>
      <Button size="lg" label="Finish session" onPress={async () => { await finish({ id, endedAt: Date.now() }); router.replace('/climbs') }} />
    </Screen>
  )
}
