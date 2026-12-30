import { usePaginatedQuery } from 'convex/react'
import { go } from '@/components/ui/Wipe'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { KindTag } from '@/components/activity/KindPicker'
import { Button } from '@/components/ui/Button'
import { ActiveFilters, FilterPanel, IconToggle } from '@/components/ui/ListBar'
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
  const [picking, setPicking] = useState(false)
  const filters = [{ label: 'Kind', value: kind, options: ACTIVITY_KINDS.map(k => [k, ACTIVITY[k].label] as const), onChange: (k?: string) => setKind(k as ActivityKind | undefined) }]
  return (
    <Screen title="History" right={
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
        <IconToggle icon="filter" label="Filters" on={!!kind} count={kind ? 1 : 0} open={picking} onPress={() => setPicking(!picking)} />
        <Button kind="secondary" label="Trends" onPress={() => go({ pathname: '/trends', params: kind ? { kind } : {} })} />
        <Button kind="secondary" label="Body" onPress={() => go('/body')} />
      </View>
    }>
      {picking ? <FilterPanel filters={filters} /> : kind && <ActiveFilters filters={filters} />}
      {kind === 'run' && <Button kind="ghost" label="Runs log: distance and pace" onPress={() => go('/runs')} style={{ alignSelf: 'flex-start' }} />}
      {kind === 'climb' && <Button kind="ghost" label="Climbing log: tops by colour" onPress={() => go('/climbs')} style={{ alignSelf: 'flex-start' }} />}
      {status !== 'LoadingFirstPage' && results.length === 0 && <Text style={{ color: theme.color.muted }}>{kind ? `No ${ACTIVITY[kind].label.toLowerCase()} activities logged yet.` : 'Nothing logged yet.'}</Text>}
      <Columns>
        {results.map((s, i) => (
          <Animated.View key={s._id} entering={enter.item(i)}>
            <Pressable accessibilityRole="button" onPress={() => go({ pathname: '/session/[id]', params: { id: s._id } }, s.kind)} style={({ pressed }) => [cardStyle, { paddingVertical: 10, gap: 2, backgroundColor: pressed ? theme.color.soft : 'transparent' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.space.sm }}>
                <Text style={{ fontWeight: '700', fontSize: 16, color: theme.color.text, flex: 1 }}>{s.workoutName}</Text>
                <Text style={{ fontSize: 20 }}>{FEELING[s.feeling ?? 0]}</Text>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.space.sm }}>
              {!kind && <KindTag kind={s.kind} />}
              <Text style={{ fontSize: 14, color: theme.color.muted, flexShrink: 1 }}>
                {new Date(s.startedAt).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })} · {s.type === 'climb' && s.climb ? `${minutes(s.startedAt, s.endedAt)} · ${s.climb.problems.length} tops` : s.type === 'run' && s.run ? `${clock(s.run.durationSec)} · ${pace(s.run.distanceM, s.run.durationSec)} /km` : `${minutes(s.startedAt, s.endedAt)} · ${s.setCount} ${s.setCount === 1 ? 'set' : 'sets'}`}
              </Text>
              </View>
            </Pressable>
          </Animated.View>
        ))}
      </Columns>
      {status === 'CanLoadMore' && <Button kind="secondary" label="Load more" onPress={() => loadMore(20)} />}
    </Screen>
  )
}
