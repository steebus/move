import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { GRADES, pyramid, summary } from '@/lib/climb'
import { minutes } from '@/lib/format'
import { theme } from '@/theme'

const rank = (g?: string) => (g ? GRADES.indexOf(g as (typeof GRADES)[number]) : -1)

/** Bouldering: the shape of what you send (last 90 days), your hardest send and flash, and every session. */
export default function Climbs() {
  const climbs = useQuery(api.climbs.list, {})
  const active = useQuery(api.climbs.active, {})
  const remove = useMutation(api.climbs.remove)
  const [confirm, setConfirm] = useState<string>()
  const since = useMemo(() => Date.now() - 90 * 86_400_000, [])
  const rows = pyramid((climbs ?? []).filter(c => c.startedAt >= since).map(c => c.problems))
  const most = Math.max(1, ...rows.map(r => r.sends))
  const all = (climbs ?? []).flatMap(c => c.problems)
  const top = summary(all).top
  const flash = all.filter(p => p.sent && p.attempts === 1).sort((a, b) => rank(b.grade) - rank(a.grade))[0]?.grade

  return (
    <Screen title="Climbing" edges={['bottom']} right={
      <Button kind="next" label={active ? 'Back to session' : 'Start climbing'} onPress={() => router.push('/climb/session')} />
    }>
      {climbs === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {climbs?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>No sessions yet. Start one at the wall and log problems as you go.</Text>}
      {top && (
        <View style={{ flexDirection: 'row', gap: theme.space.md, flexWrap: 'wrap' }}>
          {[['Hardest send', top], ['Hardest flash', flash ?? '–']].map(([l, v]) => (
            <View key={l} style={{ flexGrow: 1, minWidth: 140, borderWidth: theme.rule, borderColor: theme.color.line, padding: theme.space.md }}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>{l}</Text>
              <Text style={{ fontSize: 34, fontWeight: '700' }}>{v}</Text>
            </View>
          ))}
        </View>
      )}
      {rows.length > 0 && (
        <View style={{ gap: 4 }} accessibilityRole="summary" accessibilityLabel={`Sends by grade, last 90 days: ${rows.map(r => `${r.grade} ${r.sends}`).join(', ')}`}>
          <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700', marginBottom: theme.space.xs }}>Sends by grade · 90 days</Text>
          {rows.map(r => (
            <View key={r.grade} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <Text style={{ width: 40, fontSize: 16, fontWeight: '700' }}>{r.grade}</Text>
              <View style={{ flex: 1, height: 20 }}>
                <View style={{ width: `${(r.sends / most) * 100}%`, height: '100%', backgroundColor: theme.color.text, borderRadius: 2 }} />
              </View>
              <Text style={{ width: 92, fontSize: 15, fontVariant: ['tabular-nums'] }}>{r.sends}{r.flashes ? ` · ${r.flashes} flash` : ''}</Text>
            </View>
          ))}
        </View>
      )}
      <View>
        {climbs?.map(c => {
          const s = summary(c.problems)
          return (
            <View key={c._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 19, fontWeight: '700' }}>{s.sends} sends{s.top ? ` · top ${s.top}` : ''}{s.flashes ? ` · ${s.flashes} flashed` : ''}</Text>
                <Text style={{ fontSize: 15, color: theme.color.muted }}>
                  {new Date(c.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {minutes(c.startedAt, c.endedAt)} · {s.attempts} goes{c.place ? ` · ${c.place}` : ''}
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
