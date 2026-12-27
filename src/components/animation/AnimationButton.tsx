import { Feather } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable } from 'react-native'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { animationFor } from '@/lib/animations'
import { theme } from '@/theme'
import { AnimationView } from './AnimationView'

/** Opens an exercise's animation in a sheet. Nothing when it has none. `compact` is just the icon, for rows. */
export function AnimationButton({ exercise, compact }: { exercise: { name: string; animation?: string } | undefined; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const animation = exercise && animationFor(exercise)
  if (!animation) return null
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`See ${exercise.name} animated`} onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          minWidth: 48, minHeight: 48, flexDirection: 'row', gap: theme.space.sm, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius.pill,
          alignSelf: compact ? 'center' : 'flex-start', paddingHorizontal: compact ? 0 : theme.space.lg,
          backgroundColor: pressed ? theme.color.soft : compact ? 'transparent' : theme.color.shade,
        })}>
        <Feather name="play-circle" size={22} color={theme.color.accent} />
        {!compact && <Text style={{ fontWeight: '700', color: theme.color.accent }}>See it move</Text>}
      </Pressable>
      {open && (
        <Sheet open onClose={() => setOpen(false)} title={exercise.name}>
          <AnimationView animation={animation} />
        </Sheet>
      )}
    </>
  )
}
