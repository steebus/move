import { StyleSheet, View } from 'react-native'
import { theme } from '@/theme'

/** The floor behind every screen and sheet. Never takes touches. */
export function Paper({ color = theme.color.bg }: { color?: string }) {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }]} />
}
