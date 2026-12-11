import { useQuery } from 'convex/react'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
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
        style={{ borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: theme.space.md, marginBottom: theme.space.md, fontSize: 17, minHeight: 48 }}
      />
      {shown.map((e, i) => (
        <Animated.View key={e._id} entering={FadeIn.delay(Math.min(i, 12) * 20)}>
          <Pressable
            accessibilityRole="button"
            onPress={() => { onPick(e._id); setQ(''); onClose() }}
            style={({ pressed }) => ({ paddingVertical: theme.space.md, minHeight: 56, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, backgroundColor: pressed ? theme.color.highlight : 'transparent' })}>
            <Text style={{ fontSize: 18, fontWeight: '600' }}>{e.name}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Text style={{ color: theme.color.muted }}>{e.primaryMuscles.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')}</Text>
            </View>
          </Pressable>
        </Animated.View>
      ))}
    </Sheet>
  )
}
