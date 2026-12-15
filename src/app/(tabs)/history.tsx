import { usePaginatedQuery } from 'convex/react'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { KindTag } from '@/components/activity/KindPicker'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind } from '@/lib/activity'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { FEELING, minutes } from '@/lib/format'
import { clock, pace } from '@/lib/run'
import { enter } from '@/motion'
import { theme } from '@/theme'


/** Everything you've done, newest first; filter by kind. Runs and climbs open their own logs. */
export default function HistoryScreen() {
  const [kind, setKind] = useState<ActivityKind | undefined>()
  const { results, status, loadMore } = usePaginatedQuery(api.sessions.list, kind ? { kind } : {}, { initialNumItems: 20 })
  return (
    <Screen title="History" right={
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Button kind="secondary" label="Trends" onPress={() => router.push({ pathname: '/trends', params: kind ? { kind } : {} })} />
        <Button kind="secondary" label="Body" onPress={() => router.push('/body')} />
      </View>
    }>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: theme.space.sm, paddingVertical: 2 }}>
        <Chip label="All" selected={!kind} onPress={() => setKind(undefined)} />
        {ACTIVITY_KINDS.map(k => <Chip key={k} label={ACTIVITY[k].label} selected={kind === k} onPress={() => setKind(kind === k ? undefined : k)} />)}
      </ScrollView>
      {kind === 'run' && <Button kind="ghost" label="Runs log: distance and pace" onPress={() => router.push('/runs')} style={{ alignSelf: 'flex-start' }} />}
      {kind === 'climb' && <Button kind="ghost" label="Climbing log: tops by colour" onPress={() => router.push('/climbs')} style={{ alignSelf: 'flex-start' }} />}
      {status !== 'LoadingFirstPage' && results.length === 0 && <Text style={{ color: theme.color.muted }}>{kind ? `No ${ACTIVITY[kind].label.toLowerCase()} activities logged yet.` : 'Nothing logged yet.'}</Text>}
      <Columns>
        {results.map((s, i) => (
          <Animated.View key={s._id} entering={enter.item(i)}>
            <Pressable accessibilityRole="button" onPress={() => (s.type === 'run' ? router.push('/runs') : s.type === 'climb' ? router.push('/climbs') : router.push({ pathname: '/session/[id]', params: { id: s._id } }))} style={({ pressed }) => [cardStyle, { backgroundColor: pressed ? theme.color.soft : 'transparent' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.space.sm }}>
                <Text style={{ fontWeight: '700', fontSize: 17, color: theme.color.text, flexShrink: 1 }}>{s.workoutName}</Text>
                {!kind && <View style={{ flex: 1 }}><KindTag kind={s.kind} /></View>}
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
