import { useQuery } from 'convex/react'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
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
        style={{ borderRadius: theme.radius.sm, padding: theme.space.md, fontSize: 17, minHeight: 48, borderWidth: theme.rule, borderColor: theme.color.line }}
      />
      {exercises && exercises.length === 0 && <Text style={{ color: theme.color.muted }}>No exercises yet. Add your first one.</Text>}
      <Columns>
        {shown.map((e, i) => (
          <Animated.View key={e._id} entering={FadeInDown.delay(Math.min(i, 10) * 30).springify()} layout={LinearTransition.springify()}>
            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/exercise/[id]", params: { id: e._id } })} style={({ pressed }) => [cardStyle, { backgroundColor: pressed ? theme.color.highlight : 'transparent' }]}>
              <Text style={{ fontSize: 20, fontWeight: '700' }}>{e.name}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.space.md }}>
                {e.primaryMuscles.map(m => (
                  <Text key={m} style={{ fontSize: 15 }}>{MUSCLE_LABELS[m as Muscle] ?? m}</Text>
                ))}
                <Text style={{ color: theme.color.muted, fontSize: 15 }}>{e.equipment}</Text>
              </View>
            </Pressable>
          </Animated.View>
        ))}
      </Columns>
    </Screen>
  )
}
