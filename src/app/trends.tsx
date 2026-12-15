import { useQuery } from 'convex/react'
import { useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { WeekBars } from '@/components/body/WeekBars'
import { Screen } from '@/components/ui/Screen'
import { Segmented } from '@/components/ui/Segmented'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind } from '@/lib/activity'
import { Text } from '@/components/ui/Text'
import { weekStart } from '@/lib/week'
import { theme } from '@/theme'

const WEEKS = 12

/** The last twelve weeks of training, one small chart per measure. */
export default function Trends() {
  const params = useLocalSearchParams<{ kind?: string }>()
  const [kind, setKind] = useState<ActivityKind | 'all'>(ACTIVITY_KINDS.find(k => k === params.kind) ?? 'all')
  const range = useMemo(() => {
    const now = new Date()
    const starts = Array.from({ length: WEEKS }, (_, i) => weekStart(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (WEEKS - 1 - i))))
    return { weekStarts: starts, end: starts[WEEKS - 1] + 7 * 86_400_000 }
  }, [])
  const weeks = useQuery(api.body.weekly, kind === 'all' ? range : { ...range, kind })
  const show = (...ks: ActivityKind[]) => kind === 'all' || kind === 'mixed' || ks.includes(kind)
  const series = (k: 'workouts' | 'volume' | 'reps' | 'runKm' | 'tops') => (weeks ?? []).map(w => ({ weekStart: w.weekStart, value: w[k] }))
  return (
    <Screen title="Trends" edges={['bottom']}>
      <Segmented label="Activity" value={kind} onChange={setKind} options={[['all', 'All'], ...ACTIVITY_KINDS.map(k => [k, ACTIVITY[k].label] as const)]} />
      <Text style={{ fontSize: 17, color: theme.color.muted }}>The last {WEEKS} weeks, Monday to Sunday{kind === 'all' ? '' : `, ${ACTIVITY[kind].label.toLowerCase()} only`}.</Text>
      {weeks === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Adding it up…</Text>}
      {weeks && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
          <WeekBars title="Sessions" weeks={series('workouts')} />
          {show('workout') && <WeekBars title="Strength volume" unit="kg" weeks={series('volume')} />}
          {show('workout', 'climb') && <WeekBars title="Reps" weeks={series('reps')} />}
          {show('run') && <WeekBars title="Running" unit="km" weeks={series('runKm')} />}
          {show('climb') && <WeekBars title="Climbing tops" weeks={series('tops')} />}
        </View>
      )}
    </Screen>
  )
}
