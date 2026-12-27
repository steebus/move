import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { type Finger, FINGER_NAMES, fingersLabel, type Side } from '@/lib/injuries'
import { theme } from '@/theme'

const LENGTH = { index: 92, middle: 104, ring: 96, little: 74 } as const
const OUTSIDE_IN = ['little', 'ring', 'middle', 'index'] as const

/** Both hands as you see them looking down at their backs. Tap a finger to mark it hurt, again to clear it. */
export function HandPicker({ value, onChange }: { value: readonly string[]; onChange: (fingers: string[]) => void }) {
  const toggle = (f: Finger) => onChange(value.includes(f) ? value.filter(x => x !== f) : [...value, f])
  const digit = (side: Side, name: (typeof FINGER_NAMES)[number], style: object) => {
    const id: Finger = `${side}-${name}`
    const on = value.includes(id)
    return (
      <Pressable key={id} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${side} ${name}${name === 'thumb' ? '' : ' finger'}`}
        onPress={() => toggle(id)} hitSlop={{ top: 8, bottom: 0, left: 1, right: 1 }}
        style={({ pressed }) => [{ borderRadius: 16, borderWidth: on ? 2 : 1, borderColor: on ? theme.color.red : theme.color.outline, backgroundColor: on ? theme.color.dangerSoft : pressed ? theme.color.soft : theme.color.surface }, style]} />
    )
  }
  const hand = (side: Side) => {
    const left = side === 'left'
    const fingers = OUTSIDE_IN.map(n => digit(side, n, { flex: 1, height: LENGTH[n] }))
    const thumb = digit(side, 'thumb', { width: 32, height: 78, transform: [{ rotate: left ? '24deg' : '-24deg' }] })
    const palm = (
      <View style={{ flex: 1, gap: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>{left ? fingers : [...fingers].reverse()}</View>
        <View style={{ height: 78, borderRadius: 20, borderWidth: 1, borderColor: theme.color.outline, backgroundColor: theme.color.surface, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontWeight: '700', color: theme.color.muted }}>{left ? 'Left' : 'Right'}</Text>
        </View>
      </View>
    )
    return <View key={side} style={{ flex: 1, maxWidth: 190, flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingBottom: 4 }}>{left ? [<View key="p" style={{ flex: 1 }}>{palm}</View>, <View key="t" style={{ paddingBottom: 26 }}>{thumb}</View>] : [<View key="t" style={{ paddingBottom: 26 }}>{thumb}</View>, <View key="p" style={{ flex: 1 }}>{palm}</View>]}</View>
  }
  return (
    <View style={{ gap: theme.space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.space.xl }}>{hand('left')}{hand('right')}</View>
      <Text accessibilityLiveRegion="polite" style={{ textAlign: 'center', fontWeight: value.length ? '700' : '400', color: value.length ? theme.color.red : theme.color.muted }}>
        {fingersLabel(value) || 'Tap the fingers that hurt, or none for the whole hand.'}
      </Text>
    </View>
  )
}
