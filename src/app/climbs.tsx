import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { colourOf, pyramid, summary } from '@/lib/climb'
import { minutes } from '@/lib/format'
import { theme } from '@/theme'

const TRAINING = [
  ['circuitTabata', 'Circuit wall Tabata', '8 × 20 s on / 10 s off'],
  ['easyTabata', 'Easy climbs Tabata', '8 × 20 s on / 10 s off'],
  ['repeaters', 'Hangboard repeaters', '6 × 7 s hang / 3 s off'],
  ['maxHangs', 'Max hangs', '5 × 10 s, 3 min rest'],
  ['campus', 'Campus ladders', '5 sets, 3 min rest'],
] as const

const Swatch = ({ hex }: { hex: string }) => <View style={{ width: 16, height: 16, backgroundColor: hex, borderWidth: 1.5, borderColor: theme.color.line }} />

/** Bouldering on the colour circuits: first tops by colour, hardest first top, sessions, and training to start. */
export default function Climbs() {
  const climbs = useQuery(api.climbs.list, {})
  const active = useQuery(api.climbs.active, {})
  const remove = useMutation(api.climbs.remove)
  const training = useMutation(api.climbs.trainingWorkout)
  const [confirm, setConfirm] = useState<string>()
  const since = useMemo(() => Date.now() - 90 * 86_400_000, [])
  const recent = (climbs ?? []).filter(c => c.startedAt >= since)
  const rows = pyramid(recent.map(c => c.problems))
  const most = Math.max(1, ...rows.map(r => r.first + r.repeat))
  const all = summary((climbs ?? []).flatMap(c => c.problems))
  const r90 = summary(recent.flatMap(c => c.problems))

  return (
    <Screen title="Climbing" edges={['bottom']} right={
      <Button kind="next" label={active ? 'Back to session' : 'Start climbing'} onPress={() => router.push('/climb/session')} />
    }>
      {climbs === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {climbs?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>No sessions yet. Start one at the gym and tap tops as you go.</Text>}
      {all.tops > 0 && (
        <View style={{ flexDirection: 'row', gap: theme.space.md, flexWrap: 'wrap' }}>
          {[['Hardest first top', all.hardestFirst], ['First tops · 90 days', r90.firsts]].map(([l, v]) => (
            <View key={String(l)} style={{ flexGrow: 1, minWidth: 140, borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md }}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>{l}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
                {typeof v === 'string' && <Swatch hex={colourOf(v)!.hex} />}
                <Text style={{ fontSize: 34, fontWeight: '700' }}>{typeof v === 'string' ? colourOf(v)!.label : v ?? '–'}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
      {rows.length > 0 && (
        <View style={{ gap: 6 }} accessibilityLabel={`Tops on green and up, last 90 days: ${rows.map(r => `${r.colour} ${r.first} first, ${r.repeat} repeat`).join('; ')}`}>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>Tops · 90 days</Text>
          <View style={{ flexDirection: 'row', gap: theme.space.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 16, height: 12, backgroundColor: theme.color.text }} /><Text style={{ fontSize: 14 }}>First top</Text></View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 16, height: 12, borderWidth: 1.5, borderColor: theme.color.text }} /><Text style={{ fontSize: 14 }}>Repeat</Text></View>
          </View>
          {rows.map(r => (
            <View key={r.colour} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <View style={{ width: 84, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Swatch hex={colourOf(r.colour)!.hex} /><Text style={{ fontSize: 16, fontWeight: '700' }}>{colourOf(r.colour)!.label}</Text></View>
              <View style={{ flex: 1, height: 20, flexDirection: 'row', gap: 2 }}>
                {r.first > 0 && <View style={{ width: `${(r.first / most) * 100}%`, backgroundColor: theme.color.text, borderRadius: 2 }} />}
                {r.repeat > 0 && <View style={{ width: `${(r.repeat / most) * 100}%`, borderWidth: 1.5, borderColor: theme.color.text, borderRadius: 2 }} />}
              </View>
              <Text style={{ width: 64, fontSize: 15, fontVariant: ['tabular-nums'], textAlign: 'right' }}>{r.first} / {r.repeat}</Text>
            </View>
          ))}
        </View>
      )}

      <View style={{ gap: theme.space.sm, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>Training</Text>
        <Text style={{ fontSize: 15, color: theme.color.muted }}>Runs in the workout coach with its timer and beeps. Edit them in Workouts like any other.</Text>
        {TRAINING.map(([kind, name, detail]) => (
          <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56, borderTopWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 18, fontWeight: '600' }}>{name}</Text>
              <Text style={{ fontSize: 14, color: theme.color.muted }}>{detail}</Text>
            </View>
            <Button kind="secondary" label="Start" onPress={async () => router.push({ pathname: '/session/coach', params: { workoutId: await training({ kind }) } })} />
          </View>
        ))}
      </View>

      <View>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', marginBottom: theme.space.xs }}>Sessions</Text>
        {climbs?.map(c => {
          const s = summary(c.problems, c.laps)
          return (
            <View key={c._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 19, fontWeight: '700' }}>
                  {s.firsts} first {s.firsts === 1 ? 'top' : 'tops'}{s.hardest ? ` · hardest ${colourOf(s.hardest)!.label.toLowerCase()}` : ''}
                </Text>
                <Text style={{ fontSize: 15, color: theme.color.muted }}>
                  {new Date(c.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {minutes(c.startedAt, c.endedAt)} · {s.tops} tops ({s.warmups} warm-up, {s.repeats} repeat){s.laps ? ` · ${s.laps} laps` : ''}{c.place ? ` · ${c.place}` : ''}
                </Text>
              </View>
              <Button kind={confirm === c._id ? 'danger' : 'ghost'} label={confirm === c._id ? 'Tap to delete' : 'Delete'}
                onPress={() => (confirm === c._id ? void remove({ id: c._id }) : setConfirm(c._id))} />
            </View>
          )
        })}
      </View>
    </Screen>
  )
}
