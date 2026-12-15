import { Feather } from '@expo/vector-icons'
import { useQuery } from 'convex/react'
import { type ReactNode, useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Doc } from '../../../convex/_generated/dataModel'
import { KindPicker } from '@/components/activity/KindPicker'
import { Row } from '@/components/ui/Row'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { ACTIVITY, type ActivityKind, filterWorkouts } from '@/lib/activity'
import { enter } from '@/motion'
import { theme } from '@/theme'

export type ListedWorkout = Doc<'workouts'> & { kind: ActivityKind }
export type SheetAction = { label: string; hint?: string; icon?: 'plus' | 'play' | 'edit-3' | 'cpu' | 'clock' | 'check' | 'activity'; onPress: () => void }

/**
 * The one way into anything you do: "What kind?" first, then for that kind the things you can do here
 * (`actions`) and your workouts of that kind, favourites first. Start, log, plan and new all go through it.
 * `kind` skips straight to the second step.
 */
export function ActivitySheet({ open, onClose, title, kind: initial, actions, listTitle, onPickWorkout, pickIcon = 'chevron-right', header }: {
  open: boolean
  onClose: () => void
  title: string
  kind?: ActivityKind
  actions: (k: ActivityKind) => SheetAction[]
  listTitle?: string
  onPickWorkout?: (w: ListedWorkout) => void
  pickIcon?: 'chevron-right' | 'plus' | 'play' | 'copy'
  header?: (k: ActivityKind) => ReactNode // fields for this step (a time, how long), above the choices
}) {
  const [kind, setKind] = useState<ActivityKind | undefined>(initial)
  useEffect(() => { if (open) setKind(initial) }, [open, initial])
  const workouts = useQuery(api.workouts.list, open && kind && onPickWorkout ? {} : 'skip')
  const shown = kind ? filterWorkouts(workouts ?? [], { kind, favourites: false, q: '' }) : []

  return (
    <Sheet open={open} onClose={onClose} title={kind ? `${title} · ${ACTIVITY[kind].label}` : title}>
      {!kind ? <>
        <Text style={{ fontSize: 17, color: theme.color.muted, marginBottom: theme.space.md }}>What kind?</Text>
        <KindPicker onPick={setKind} />
      </> : (
        <View style={{ gap: theme.space.xs }}>
          {!initial && (
            <Pressable accessibilityRole="button" onPress={() => setKind(undefined)} hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', minHeight: 44 }}>
              <Feather name="chevron-left" size={18} color={theme.color.accent} />
              <Text style={{ fontSize: 15, fontWeight: '700', color: theme.color.accent }}>Change kind</Text>
            </Pressable>
          )}
          {header?.(kind)}
          {actions(kind).map((a, i) => (
            <Animated.View key={a.label} entering={enter.item(i)}>
              <Row label={a.label} onPress={() => { onClose(); a.onPress() }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, paddingHorizontal: theme.space.sm, backgroundColor: theme.color.shade, marginBottom: theme.space.xs }}>
                <Feather name={a.icon ?? 'plus'} size={20} color={theme.color.accent} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '700' }}>{a.label}</Text>
                  {a.hint && <Text style={{ fontSize: 14, color: theme.color.muted }}>{a.hint}</Text>}
                </View>
              </Row>
            </Animated.View>
          ))}
          {onPickWorkout && <>
            <Text style={{ fontSize: 15, fontWeight: '700', color: theme.color.muted, marginTop: theme.space.md }}>{listTitle ?? 'Your workouts'}</Text>
            {workouts === undefined && <Text style={{ fontSize: 16, color: theme.color.muted }}>Reading your log…</Text>}
            {workouts && shown.length === 0 && <Text style={{ fontSize: 16, color: theme.color.muted }}>No {ACTIVITY[kind].label.toLowerCase()} activities saved yet.</Text>}
            {shown.map((w, i) => (
              <Animated.View key={w._id} entering={enter.item(actions(kind).length + i)}>
                <Row label={w.name} onPress={() => { onClose(); onPickWorkout(w) }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, borderBottomWidth: 1, borderColor: theme.color.line, borderRadius: 0, paddingHorizontal: theme.space.sm }}>
                  {w.favourite && <Feather name="star" size={16} color={theme.color.accent} />}
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: '600' }}>{w.name}</Text>
                    <Text style={{ fontSize: 14, color: theme.color.muted }}>{w.blocks.length} {w.blocks.length === 1 ? 'block' : 'blocks'}</Text>
                  </View>
                  <Feather name={pickIcon} size={20} color={theme.color.accent} />
                </Row>
              </Animated.View>
            ))}
          </>}
        </View>
      )}
    </Sheet>
  )
}
