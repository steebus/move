import { usePaginatedQuery } from 'convex/react'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { FEELING, minutes } from '@/lib/format'
import { clock, pace } from '@/lib/run'
import { enter } from '@/motion'
import { theme } from '@/theme'


export default function HistoryScreen() {
  const { results, status, loadMore } = usePaginatedQuery(api.sessions.list, {}, { initialNumItems: 20 })
  return (
    <Screen title="History" right={
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Button kind="secondary" label="Trends" onPress={() => router.push('/trends')} />
        <Button kind="secondary" label="Body" onPress={() => router.push('/body')} />
      </View>
    }>
      {status !== 'LoadingFirstPage' && results.length === 0 && <Text style={{ color: theme.color.muted }}>No workouts logged yet.</Text>}
      <Columns>
        {results.map((s, i) => (
          <Animated.View key={s._id} entering={enter.item(i)}>
            <Pressable accessibilityRole="button" onPress={() => (s.type === 'run' ? router.push('/runs') : s.type === 'climb' ? router.push('/climbs') : router.push({ pathname: '/session/[id]', params: { id: s._id } }))} style={({ pressed }) => [cardStyle, { backgroundColor: pressed ? theme.color.soft : 'transparent' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ fontWeight: '700', fontSize: 17, color: theme.color.text }}>{s.workoutName}</Text>
                <Text style={{ fontSize: 20 }}>{FEELING[s.feeling ?? 0]}</Text>
              </View>
              <Text style={{ color: theme.color.muted }}>
                {new Date(s.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {s.type === 'climb' && s.climb ? `${minutes(s.startedAt, s.endedAt)} · ${s.climb.problems.length} tops` : s.type === 'run' && s.run ? `${clock(s.run.durationSec)} · ${pace(s.run.distanceM, s.run.durationSec)} /km` : `${minutes(s.startedAt, s.endedAt)} · ${s.setCount} ${s.setCount === 1 ? 'set' : 'sets'}`}
              </Text>
            </Pressable>
          </Animated.View>
        ))}
      </Columns>
      {status === 'CanLoadMore' && <Button kind="secondary" label="Load more" onPress={() => loadMore(20)} />}
    </Screen>
  )
}
