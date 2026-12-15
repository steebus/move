import { useCallback, useEffect, useRef, useState } from 'react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Button } from '@/components/ui/Button'
import { Text } from '@/components/ui/Text'
import { enter, exit } from '@/motion'
import { theme } from '@/theme'

type Note = { message: string; undo?: () => void; key: number }

/** A short note along the bottom, with Undo when the last action can be taken back. Pass `toast` to Screen's overlay. */
export function useToast() {
  const [note, setNote] = useState<Note | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const show = useCallback((message: string, undo?: () => void) => {
    clearTimeout(timer.current)
    setNote({ message, undo, key: Date.now() })
    timer.current = setTimeout(() => setNote(null), undo ? 6000 : 3000)
  }, [])
  const toast = note && (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: theme.space.xl, alignItems: 'center', paddingHorizontal: theme.space.lg }}>
      <Animated.View key={note.key} entering={enter.fade} exiting={exit.fade} accessibilityLiveRegion="polite"
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, maxWidth: 520, width: '100%', backgroundColor: theme.color.text, borderRadius: theme.radius.md, paddingLeft: theme.space.lg, paddingRight: theme.space.xs, paddingVertical: theme.space.xs, minHeight: 56, boxShadow: theme.lift }}>
        <Text style={{ flex: 1, color: theme.color.bg, fontSize: 16, fontWeight: '600' }}>{note.message}</Text>
        {note.undo && <Button kind="next" label="Undo" onPress={() => { note.undo!(); clearTimeout(timer.current); setNote(null) }} />}
      </Animated.View>
    </View>
  )
  return { toast, show }
}
