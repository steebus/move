import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { enter, useMotion } from '@/motion'
import { theme } from '@/theme'

export type Bar = { label: string; pct: number; best: boolean }
const HEIGHT = 140

/** Each set's load in order, against a 100% line (your best before this session). Tap a bar to see which set. */
export function LoadBars({ bars }: { bars: Bar[] }) {
  const { reduce } = useMotion()
  const [picked, setPicked] = useState<number>()
  const top = Math.max(110, ...bars.map(b => b.pct))
  const at = (p: number) => (p / top) * HEIGHT
  const sel = picked === undefined ? undefined : bars[picked]
  return (
    <View style={{ gap: theme.space.sm }} accessibilityLabel={`Load by set: ${bars.map(b => `${b.label}, ${b.pct}%`).join('; ')}`}>
      <View style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: at(100), borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: theme.color.muted }} />
        {bars.map((b, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${b.label}, ${b.pct}%`} onPress={() => setPicked(picked === i ? undefined : i)}
            hitSlop={{ top: 8, bottom: 8 }} style={{ flex: 1, maxWidth: 28, height: HEIGHT, justifyContent: 'flex-end' }}>
            <Animated.View entering={reduce ? undefined : enter.item(i)} style={{
              height: Math.max(3, at(b.pct)), borderRadius: 2,
              backgroundColor: b.best ? theme.color.red : theme.color.accent, opacity: picked === undefined || picked === i ? 1 : 0.45,
            }} />
          </Pressable>
        ))}
      </View>
      <Text style={{ fontSize: 15, color: theme.color.muted }}>{sel ? `${sel.label} · ${sel.pct}%` : 'Dashed line: your best before today. Tap a bar.'}</Text>
    </View>
  )
}
