import type { ComponentProps } from 'react'
import { Text as RNText, TextInput as RNTextInput, StyleSheet, type TextProps } from 'react-native'
import Animated from 'react-native-reanimated'
import { familyFor, theme } from '@/theme'

const withFamily = (style: TextProps['style']) => {
  const flat = StyleSheet.flatten(style) ?? {}
  return [{ color: theme.color.text }, style, { fontFamily: flat.fontFamily ?? familyFor(flat.fontWeight), fontWeight: undefined }]
}

/** The app's text: Atkinson Hyperlegible at the right weight, graphite by default. */
export const Text = (p: ComponentProps<typeof RNText>) => <RNText {...p} style={withFamily(p.style)} />
export const TextInput = (p: ComponentProps<typeof RNTextInput>) => (
  <RNTextInput placeholderTextColor={theme.color.muted} {...p} style={withFamily(p.style) as TextProps['style']} />
)
export const AnimatedText = Animated.createAnimatedComponent(Text)
