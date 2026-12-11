import { useQuery } from 'convex/react'
import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Sheet } from '@/components/ui/Sheet'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { theme } from '@/theme'

export function ExercisePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (id: Id<'exercises'>) => void }) {
  const exercises = useQuery(api.exercises.list, open ? {} : 'skip')
  const [q, setQ] = useState('')
  const shown = (exercises ?? []).filter(e => e.name.toLowerCase().includes(q.trim().toLowerCase()))
  return (
    <Sheet open={open} onClose={onClose} title="Add exercise">
      <TextInput
        value={q} onChangeText={setQ} placeholder="Search" autoFocus
        style={{ borderWidth: 1, borderColor: theme.color.line, borderRadius: theme.radius.md, padding: theme.space.md, marginBottom: theme.space.md, fontSize: 16 }}
      />
      {shown.map((e, i) => (
        <Animated.View key={e._id} entering={FadeIn.delay(Math.min(i, 12) * 20)}>
          <Pressable
            onPress={() => { onPick(e._id); setQ(''); onClose() }}
            style={({ pressed }) => ({ paddingVertical: theme.space.md, borderBottomWidth: 1, borderColor: theme.color.line, opacity: pressed ? 0.6 : 1 })}>
            <Text style={{ fontSize: 17, fontWeight: '600', color: theme.color.text }}>{e.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Text style={{ color: theme.color.muted }}>{e.primaryMuscles.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')}</Text>
            </View>
          </Pressable>
        </Animated.View>
      ))}
    </Sheet>
  )
}
