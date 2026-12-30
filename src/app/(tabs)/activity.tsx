import { Feather } from '@expo/vector-icons'
import { useMutation, useQuery } from 'convex/react'
import { go } from '@/components/ui/Wipe'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Block } from '../../../convex/schema'
import { ActivitySheet, type SheetAction } from '@/components/activity/ActivitySheet'
import { newActions } from '@/components/activity/actions'
import { KindIcon } from '@/components/activity/KindPicker'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { Row } from '@/components/ui/Row'
import { ListBar } from '@/components/ui/ListBar'
import { Star } from '@/components/ui/Star'
import { DEFAULT_SORT, type Sort, sortItems, usageLabel, workoutUsage } from '@/lib/sort'
import { Text } from '@/components/ui/Text'
import { EquipmentButton } from '@/components/workout/EquipmentButton'
import { useLayout } from '@/layout'
import { ACTIVITY, ACTIVITY_KINDS, type ActivityKind, filterWorkouts, type WorkoutFilter } from '@/lib/activity'
import { CLIMB_TRAINING } from '@/lib/climb'
import { durationLabel, workoutStats } from '@/lib/workoutStats'
import { enter, layout } from '@/motion'
import { theme } from '@/theme'

const describe = (b: Block) =>
  b.kind === 'timed'
    ? `Timed ${b.rounds}×${b.workSec}/${b.restSec}s`
    : `${b.exercises.length === 1 ? 'Sets' : b.exercises.length === 2 ? 'Superset' : `Circuit of ${b.exercises.length}`} · ${b.rounds ?? 'open'} rounds`

/**
 * Everything you do, in one list: workouts, runs, climbs and mixed sessions. Filter by kind, favourites or name.
 * A kind's own tools (log a run, a climbing session, the climbing training presets) show only under that kind.
 */
export default function ActivityScreen() {
  const workouts = useQuery(api.workouts.list)
  const all = useQuery(api.exercises.list)
  const program = useQuery(api.programs.list, {})?.find(p => p.active)
  const climbing = useQuery(api.climbs.active, {})
  const training = useMutation(api.climbs.trainingWorkout)
  const favourite = useMutation(api.workouts.setFavourite)
  const duplicate = useMutation(api.workouts.duplicate)
  const exercises = useMemo(() => new Map((all ?? []).map(e => [e._id as string, e])), [all])
  const { columns } = useLayout()
  const [filter, setFilter] = useState<WorkoutFilter>({ kind: 'all', favourites: false, q: '' })
  const [creating, setCreating] = useState(false)
  const exUsage = useQuery(api.exercises.usage, {})
  const wUsage = useQuery(api.workouts.usage, {})
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const now = Date.now()
  const usageOf = useMemo(() => new Map((workouts ?? []).map(w => [w._id as string,
    workoutUsage(wUsage?.[w._id], w.blocks.flatMap(b => b.exercises.map(e => e.exerciseId)), id => exUsage?.[id])])), [workouts, wUsage, exUsage])
  const shown = sortItems(filterWorkouts(workouts ?? [], filter), sort, id => usageOf.get(id), now)
  const made = new Set((workouts ?? []).map(w => w.name))
  const presets = CLIMB_TRAINING.filter(([, name]) => !made.has(name))
  const glance = (blocks: Block[]) => {
    const st = workoutStats(blocks, id => exercises.get(id))
    return `${st.open ? '≈ ' : '~'}${durationLabel(st.seconds)} · ${st.exercises} ex · ${st.sets} ${st.sets === 1 ? 'set' : 'sets'}`
  }
  const quick: SheetAction[] = filter.kind === 'run'
    ? [{ label: 'Log a run', onPress: () => go('/run/log') }, { label: 'Interval timer', onPress: () => go('/run/intervals') }, { label: 'Runs log', onPress: () => go('/runs') }]
    : filter.kind === 'climb'
      ? [{ label: climbing ? 'Back to climbing' : 'Climbing session', onPress: () => go('/climb/session') }, { label: 'Climbing log', onPress: () => go('/climbs') }]
      : []

  return (
    <Screen title="Activity" right={<View style={{ flexDirection: 'row', gap: theme.space.sm }}>
      <Button kind="secondary" label="Generate" onPress={() => go({ pathname: '/workout/generate', params: filter.kind === 'all' ? {} : { kind: filter.kind } })} />
      <Button label="New" onPress={() => setCreating(true)} />
    </View>}>
      {climbing && filter.kind !== 'climb' && (
        <Button kind="next" label="Climbing session in progress · back to it" onPress={() => go('/climb/session')} />
      )}

      <Row onPress={() => go('/programs')} style={[cardStyle, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 8 }]}>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '700' }}>{program ? program.name : 'Programs'}</Text>
          <Text numberOfLines={1} style={{ fontSize: 14, color: theme.color.muted }}>{program ? `Your program · ${program.weeks} weeks, ${program.days.length} sessions a week` : 'Weeks of workouts that build up'}</Text>
        </View>
        <Feather name="chevron-right" size={20} color={theme.color.muted} />
      </Row>

      <ListBar
        search={{ value: filter.q, onChange: q => setFilter({ ...filter, q }), placeholder: 'Search', label: 'Search activities' }}
        favourites={{ on: filter.favourites, onChange: favourites => setFilter({ ...filter, favourites }) }}
        filters={[{
          label: 'Kind', value: filter.kind === 'all' ? undefined : filter.kind, options: ACTIVITY_KINDS.map(k => [k, ACTIVITY[k].label] as const),
          onChange: k => setFilter({ ...filter, kind: (k as ActivityKind | undefined) ?? 'all' }),
        }]}
        sort={{ value: sort, onChange: setSort }}
      />

      {quick.length > 0 && (
        <Animated.View entering={enter.fade} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {quick.map((a, i) => <Button key={a.label} kind={i === 0 ? 'next' : 'secondary'} label={a.label} onPress={a.onPress} style={{ flexGrow: 1 }} />)}
        </Animated.View>
      )}

      {workouts?.length === 0 && <Text style={{ color: theme.color.muted }}>Nothing saved yet. Tap New: pick what kind, then build it, generate it or just log it.</Text>}
      {workouts && workouts.length > 0 && shown.length === 0 && (
        <Text style={{ color: theme.color.muted }}>
          {filter.favourites ? 'No favourites here yet. Tap the star on an activity to keep it at the top.' : `No ${filter.kind === 'all' ? '' : `${ACTIVITY[filter.kind].label.toLowerCase()} `}activities${filter.q ? ` matching “${filter.q}”` : ''} yet.`}
        </Text>
      )}
      <Columns>
        {shown.map((w, i) => (
          <Animated.View key={w._id} entering={enter.item(i)} layout={layout}>
            <View style={[cardStyle, { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 8, paddingLeft: 4, paddingRight: 10 }]}>
              <Star on={!!w.favourite} label={w.name} onChange={f => void favourite({ id: w._id, favourite: f })} />
              <Pressable accessibilityRole="button" accessibilityLabel={`Edit ${w.name}`} onPress={() => go({ pathname: '/workout/edit', params: { id: w._id } })}
                style={({ pressed }) => ({ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: theme.space.md, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <KindIcon kind={w.kind} />
                    <Text numberOfLines={1} style={{ fontSize: 17, fontWeight: '700', color: theme.color.text, flexShrink: 1 }}>{w.name}</Text>
                  </View>
                  {all && <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] }}>{glance(w.blocks)}</Text>}
                  <Text numberOfLines={1} style={{ fontSize: 13, color: theme.color.muted }}>
                    {!!usageLabel(sort.key, usageOf.get(w._id), now) && <Text style={{ fontSize: 13, fontWeight: '700', color: theme.color.accent }}>{usageLabel(sort.key, usageOf.get(w._id), now)} · </Text>}
                    {[w.goal, w.blocks.map(describe).join(' + ')].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                {all && columns > 1 && <BodyMap mode="heat" levels={workoutStats(w.blocks, id => exercises.get(id)).levels} scale={0.12} />}
              </Pressable>
              <EquipmentButton name={w.name} blocks={w.blocks} compact />
              <Pressable accessibilityRole="button" accessibilityLabel={`Start ${w.name}`} hitSlop={4} onPress={() => go({ pathname: '/session/coach', params: { workoutId: w._id } })}
                style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.accentPress : theme.color.accent })}>
                <Feather name="play" size={19} color={theme.color.accentText} style={{ marginLeft: 3 }} />
              </Pressable>
            </View>
          </Animated.View>
        ))}
      </Columns>

      {filter.kind === 'climb' && !filter.favourites && presets.length > 0 && (
        <View style={{ gap: theme.space.xs }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: theme.color.muted }}>Climbing training to try</Text>
          {presets.map(([kind, name, detail]) => (
            <View key={kind} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 48, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 16, fontWeight: '600' }}>{name}</Text>
                <Text style={{ fontSize: 14, color: theme.color.muted }}>{detail}</Text>
              </View>
              <Button kind="secondary" label="Start" onPress={async () => go({ pathname: '/session/coach', params: { workoutId: await training({ kind }) } })} />
            </View>
          ))}
        </View>
      )}

      <ActivitySheet open={creating} onClose={() => setCreating(false)} title="New"
        kind={filter.kind === 'all' ? undefined : filter.kind}
        actions={newActions} listTitle="Or start from a copy of one of yours" pickIcon="copy"
        onPickWorkout={async w => go({ pathname: '/workout/edit', params: { id: await duplicate({ id: w._id }) } })} />
    </Screen>
  )
}
