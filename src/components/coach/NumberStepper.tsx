import { useEffect } from 'react'
import { Pressable, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated'
import { Text, TextInput } from '@/components/ui/Text'
import { springs } from '@/motion'
import { haptic } from '@/platform'
import { theme } from '@/theme'

type Props = { label: string; value: number | undefined; step: number; unit?: string; onChange: (v: number | undefined) => void; big?: boolean; size?: number }

/**
 * The label, the number in big pencil numerals (tap to type one), and a ruled − | + box beneath it.
 * The number gives a small pop when it changes; the input itself never remounts, so typing keeps focus.
 */
export function NumberStepper({ label, value, step, unit, onChange, big, size: shared }: Props) {
  const size = shared ?? (big ? 58 : 40) // steppers side by side get one shared size from SetInputs
  const pop = useSharedValue(1)
  useEffect(() => { pop.value = withSequence(withTiming(1.06, { duration: 60 }), withSpring(1, springs.bouncy)) }, [value, pop])
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))
  const bump = (d: number) => {
    haptic('light')
    onChange(Math.max(0, Math.round(((value ?? 0) + d) * 100) / 100))
  }
  const cell = (sign: '−' | '+', d: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${d < 0 ? 'Less' : 'More'} ${label}`}
      onPress={() => bump(d)}
      style={({ pressed }) => ({
        flex: 1, minHeight: big ? 64 : 52, alignItems: 'center', justifyContent: 'center',
        backgroundColor: pressed ? theme.color.highlight : 'transparent',
        borderLeftWidth: d > 0 ? theme.rule : 0, borderColor: theme.color.line,
      })}>
      <Text style={{ fontSize: big ? 40 : 30, fontWeight: '500', lineHeight: big ? 44 : 34 }}>{sign}</Text>
    </Pressable>
  )
  return (
    <View style={{ flex: 1, gap: theme.space.xs, minWidth: 140 }}>
      <Text style={{ fontSize: big ? 22 : 17, fontWeight: '600' }}>{label}</Text>
      {/* Fixed row height (the two-digit size) so steppers side by side keep their ± boxes level. */}
      <View style={{ height: size * 1.15, justifyContent: 'flex-end' }}>
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center' }, popStyle]}>
          <TextInput
            value={value === undefined ? '' : String(value)}
            placeholder="–"
            keyboardType="decimal-pad"
            selectTextOnFocus
            onChangeText={t => onChange(t === '' ? undefined : Number(t.replace(',', '.')) || 0)}
            style={{ fontSize: size, lineHeight: size * 1.15, height: size * 1.15, fontWeight: '700', textAlign: 'center', flexShrink: 1, minWidth: 0, width: '100%', padding: 0, fontVariant: ['tabular-nums'] }}
            accessibilityLabel={unit ? `${label} in ${unit}` : label}
          />
        {unit ? <Text style={{ fontSize: big ? 22 : 18, fontWeight: '600', marginLeft: 4 }}>{unit}</Text> : null}
      </Animated.View>
      </View>
      <View style={{ flexDirection: 'row', borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm }}>
        {cell('−', -step)}
        {cell('+', step)}
      </View>
    </View>
  )
}
