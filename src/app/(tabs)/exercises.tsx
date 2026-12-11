import { useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { cardStyle, Columns, Screen } from '@/components/ui/Screen'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { theme } from '@/theme'

export default function ExercisesScreen() {
  const exercises = useQuery(api.exercises.list)
  const [q, setQ] = useState('')
  const shown = (exercises ?? []).filter(e => `${e.name} ${e.primaryMuscles.join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Screen title="Exercises" right={<Button label="New" onPress={() => router.push('/exercise/edit')} />}>
      <TextInput
        value={q} onChangeText={setQ} placeholder="Search by name or muscle" accessibilityLabel="Search exercises"
        style={{ backgroundColor: theme.color.surface, borderRadius: theme.radius.md, padding: theme.space.md, fontSize: 16, borderWidth: 1, borderColor: theme.color.line }}
      />
      {exercises && exercises.length === 0 && <Text style={{ color: theme.color.muted }}>No exercises yet. Add your first one.</Text>}
      <Columns>
        {shown.map((e, i) => (
          <Animated.View key={e._id} entering={FadeInDown.delay(Math.min(i, 10) * 30).springify()} layout={LinearTransition.springify()}>
            <Pressable onPress={() => router.push({ pathname: "/exercise/[id]", params: { id: e._id } })} style={({ pressed }) => [cardStyle, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
              <Text style={{ fontSize: 18, fontWeight: '700', color: theme.color.text }}>{e.name}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {e.primaryMuscles.map(m => (
                  <Text key={m} style={{ backgroundColor: theme.color.heat[0], color: theme.color.text, borderRadius: theme.radius.pill, paddingHorizontal: 10, paddingVertical: 3, fontSize: 13, overflow: 'hidden' }}>
                    {MUSCLE_LABELS[m as Muscle] ?? m}
                  </Text>
                ))}
                <Text style={{ color: theme.color.muted, fontSize: 13, paddingVertical: 3 }}>{e.equipment}</Text>
              </View>
            </Pressable>
          </Animated.View>
        ))}
      </Columns>
    </Screen>
  )
}
