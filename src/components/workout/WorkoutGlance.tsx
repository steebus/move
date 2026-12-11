import { View } from 'react-native'
import type { Block } from '../../../convex/schema'
import { BodyMap } from '@/components/body/BodyMap'
import { Text } from '@/components/ui/Text'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { durationLabel, workoutStats } from '@/lib/workoutStats'
import { theme } from '@/theme'

type Ex = { primaryMuscles: string[]; secondaryMuscles: string[] }

/**
 * A workout at a glance: roughly how long, how many exercises and sets, and the body hatched light to heavy
 * where it works. `small` is for lists, where it mustn't crowd the card.
 */
export function WorkoutGlance({ blocks, exercises, small }: { blocks: Block[]; exercises: Map<string, Ex>; small?: boolean }) {
  const s = workoutStats(blocks, id => exercises.get(id))
  const top = Object.entries(s.load).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m]) => MUSCLE_LABELS[m as Muscle] ?? m)
  const time = `${s.open ? '≈ ' : '~'}${durationLabel(s.seconds)}`
  if (!s.exercises) return null
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md }}>
      <View style={{ flex: 1, gap: small ? 0 : 4 }}>
        <Text style={{ fontSize: small ? 17 : 30, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{time}</Text>
        <Text style={{ fontSize: small ? 14 : 16, fontVariant: ['tabular-nums'] }}>
          {s.exercises} {s.exercises === 1 ? 'exercise' : 'exercises'} · {s.sets} sets
        </Text>
        {!small && top.length > 0 && <Text style={{ fontSize: 15, color: theme.color.muted }}>Mostly {top.join(', ')}</Text>}
        {!small && s.open && <Text style={{ fontSize: 13, color: theme.color.muted }}>Open blocks counted as 3 rounds</Text>}
      </View>
      <BodyMap mode="heat" levels={s.levels} scale={small ? 0.28 : 0.42} />
    </View>
  )
}
