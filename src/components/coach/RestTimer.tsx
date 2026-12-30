import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { numeral, theme } from '@/theme'

/** The countdown for a rest or a timed interval: big digits on one line with what they're for. */
export function RestTimer({ remaining, label, color = theme.color.accent, size = 84 }: { remaining: number; label: string; color?: string; size?: number }) {
  return (
    <View accessible accessibilityRole="timer" accessibilityLabel={`${label}: ${remaining} seconds left`}
      style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', gap: theme.space.md }}>
      <Text style={[numeral(size), { color }]}>
        {Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}
      </Text>
      <Text style={{ fontWeight: '700', fontSize: 16, letterSpacing: 1.5, color: theme.color.muted }}>{label.toUpperCase()}</Text>
    </View>
  )
}
