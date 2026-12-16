import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { durations, ease, useMotion } from '@/motion'
import { theme } from '@/theme'

export type Bar = { label: string; pct: number; best: boolean }
const HEIGHT = 140

/** Each set's load in order, against a 100% line (your best before this session). Tap a bar to see which set. */
export function LoadBars({ bars }: { bars: Bar[] }) {
  const { reduce } = useMotion()
  const [picked, setPicked] = useState<number>()
  useEffect(() => setPicked(undefined), [bars.length]) // an edit can shift which set an index points at
  const top = Math.max(110, ...bars.map(b => b.pct))
  const at = (p: number) => (p / top) * HEIGHT
  const sel = picked === undefined ? undefined : bars[picked]
  return (
    <View style={{ gap: theme.space.sm }}>
      <View style={{ height: HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {/* Dashes drawn as views: Android won't dash a one-sided border. */}
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: at(100), height: 1.5, flexDirection: 'row', gap: 4, overflow: 'hidden' }}>
          {Array.from({ length: 60 }, (_, i) => <View key={i} style={{ width: 6, height: 1.5, backgroundColor: theme.color.muted }} />)}
        </View>
        {bars.map((b, i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={`${b.label}, ${b.pct}%`} onPress={() => setPicked(picked === i ? undefined : i)}
            hitSlop={{ top: 8, bottom: 8 }} style={{ flex: 1, maxWidth: 28, height: HEIGHT, justifyContent: 'flex-end' }}>
            <Grow i={i} reduce={!!reduce} style={{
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

/** A bar rising from the baseline in sequence, like a session building up. */
function Grow({ i, reduce, style }: { i: number; reduce: boolean; style: object }) {
  const h = useSharedValue(reduce ? 1 : 0)
  useEffect(() => { if (!reduce) h.value = withDelay(Math.min(i, 30) * 35, withTiming(1, { duration: durations.slow, easing: ease })) }, [i, reduce, h])
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: h.value }], transformOrigin: 'bottom' }))
  return <Animated.View style={[style, grow]} />
}
