import { useQuery } from 'convex/react'
import { useMemo } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { WeekBars } from '@/components/body/WeekBars'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { weekStart } from '@/lib/week'
import { theme } from '@/theme'

const WEEKS = 12

/** The last twelve weeks of training, one small chart per measure. */
export default function Trends() {
  const args = useMemo(() => {
    const now = new Date()
    const starts = Array.from({ length: WEEKS }, (_, i) => weekStart(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * (WEEKS - 1 - i))))
    return { weekStarts: starts, end: starts[WEEKS - 1] + 7 * 86_400_000 }
  }, [])
  const weeks = useQuery(api.body.weekly, args)
  const series = (k: 'workouts' | 'volume' | 'reps' | 'runKm' | 'tops') => (weeks ?? []).map(w => ({ weekStart: w.weekStart, value: w[k] }))
  return (
    <Screen title="Trends" edges={['bottom']}>
      <Text style={{ fontSize: 17, color: theme.color.muted }}>The last {WEEKS} weeks, Monday to Sunday.</Text>
      {weeks === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Adding it up…</Text>}
      {weeks && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
          <WeekBars title="Sessions" weeks={series('workouts')} />
          <WeekBars title="Strength volume" unit="kg" weeks={series('volume')} />
          <WeekBars title="Reps" weeks={series('reps')} />
          <WeekBars title="Running" unit="km" weeks={series('runKm')} />
          <WeekBars title="Climbing tops" weeks={series('tops')} />
        </View>
      )}
    </Screen>
  )
}
