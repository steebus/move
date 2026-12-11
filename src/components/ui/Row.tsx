import type { ReactNode } from 'react'
import { Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { theme } from '@/theme'

/** A tappable line in a list: pencil-shaded on hover, highlighter on press. */
export function Row({ onPress, children, style, label }: { onPress: () => void; children: ReactNode; style?: StyleProp<ViewStyle>; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={state => [
        { minHeight: 56, justifyContent: 'center' },
        style,
        // `hovered` exists on web only; RN's types don't list it.
        { backgroundColor: state.pressed ? theme.color.highlight : (state as { hovered?: boolean }).hovered ? theme.color.shade : 'transparent' },
      ]}>
      {children}
    </Pressable>
  )
}
