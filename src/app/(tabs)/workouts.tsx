import { useQuery } from 'convex/react'
import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Block } from '../../../convex/schema'
import { Button } from '@/components/ui/Button'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { theme } from '@/theme'

const describe = (b: Block) =>
  b.kind === 'timed'
    ? `Timed ${b.rounds}×${b.workSec}/${b.restSec}s`
    : `${b.exercises.length === 1 ? 'Sets' : b.exercises.length === 2 ? 'Superset' : `Circuit of ${b.exercises.length}`} · ${b.rounds ?? 'open'} rounds`

export default function WorkoutsScreen() {
  const workouts = useQuery(api.workouts.list)
  return (
    <Screen title="Workouts" right={<View style={{ flexDirection: 'row', gap: theme.space.sm }}><Button kind="next" label="Generate" onPress={() => router.push('/workout/generate')} /><Button label="New" onPress={() => router.push('/workout/edit')} /></View>}>
      {workouts?.length === 0 && <Text style={{ color: theme.color.muted }}>No workouts yet. Build one from blocks: straight sets, supersets, circuits or Tabata.</Text>}
      <Columns>
        {(workouts ?? []).map((w, i) => (
          <Animated.View key={w._id} entering={FadeInDown.delay(i * 40).springify()}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/workout/edit', params: { id: w._id } })} style={({ pressed }) => [cardStyle, { gap: theme.space.md, backgroundColor: pressed ? theme.color.highlight : 'transparent' }]}>
              <View>
                <Text style={{ fontSize: 20, fontWeight: '700', color: theme.color.text }}>{w.name}</Text>
                {w.goal && <Text style={{ color: theme.color.accent, fontWeight: '700' }}>{w.goal}</Text>}
              </View>
              {w.blocks.map((b, j) => <Text key={j} style={{ color: theme.color.muted }}>{describe(b)}</Text>)}
              <Button label="Start" onPress={() => router.push({ pathname: '/session/coach', params: { workoutId: w._id } })} />
            </Pressable>
          </Animated.View>
        ))}
      </Columns>
    </Screen>
  )
}
