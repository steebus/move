import { useMutation, useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { ProgressChart } from '@/components/exercise/ProgressChart'
import { Button } from '@/components/ui/Button'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { FEELING } from '@/lib/format'
import { clock, pace } from '@/lib/run'
import { theme } from '@/theme'

/** Every run, newest first, with distance over time and the fastest pace marked. */
export default function Runs() {
  const runs = useQuery(api.runs.list, {})
  const remove = useMutation(api.runs.remove)
  const [confirm, setConfirm] = useState<string>()
  const points = [...(runs ?? [])].reverse().map(r => ({ at: r.startedAt, value: Math.round(r.distanceM / 10) / 100 }))
  const fastest = (runs ?? []).reduce<string | undefined>((best, r) => {
    const b = runs!.find(x => x._id === best)
    return !b || r.durationSec / r.distanceM < b.durationSec / b.distanceM ? r._id : best
  }, undefined)

  return (
    <Screen title="Runs" edges={['bottom']} right={
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Button kind="secondary" label="Intervals" onPress={() => router.push('/run/intervals')} />
        <Button kind="next" label="Log a run" onPress={() => router.push('/run/log')} />
      </View>
    }>
      {runs === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {runs?.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>No runs yet. Log one, or run the interval timer and log it after.</Text>}
      <ProgressChart metric="runKm" points={points} />
      <View>
        {runs?.map(r => (
          <View key={r._id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <Pressable accessibilityRole="button" accessibilityHint="Open to edit" onPress={() => router.push({ pathname: '/session/[id]', params: { id: r._id } })} style={{ flex: 1, paddingVertical: theme.space.sm }}>
              <Text style={{ fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] }}>
                {Math.round(r.distanceM / 10) / 100} km · {clock(r.durationSec)} · {pace(r.distanceM, r.durationSec)} /km
                {r._id === fastest && runs.length > 1 ? <Text style={{ color: theme.color.red }}>  fastest</Text> : null}
              </Text>
              <Text style={{ fontSize: 15, color: theme.color.muted }}>
                {new Date(r.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                {r.feeling ? ` · ${FEELING[r.feeling]}` : ''}{r.note ? ` · ${r.note}` : ''}
              </Text>
            </Pressable>
            <Button kind={confirm === r._id ? 'danger' : 'ghost'} label={confirm === r._id ? 'Tap to delete' : 'Delete'}
              onPress={() => (confirm === r._id ? void remove({ id: r._id }) : setConfirm(r._id))} />
          </View>
        ))}
      </View>
    </Screen>
  )
}
