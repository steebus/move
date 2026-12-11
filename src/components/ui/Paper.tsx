import { StyleSheet, View } from 'react-native'
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg'
import { theme } from '@/theme'

export const GRID = 16 // one graph-paper square, in dp

/** Graph-paper ground: the page every screen is drawn on. Sits behind content and never takes touches. */
export function Paper() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <Pattern id="grid" width={GRID} height={GRID} patternUnits="userSpaceOnUse">
            <Line x1={0} y1={0} x2={GRID} y2={0} stroke={theme.color.grid} strokeWidth={0.75} />
            <Line x1={0} y1={0} x2={0} y2={GRID} stroke={theme.color.grid} strokeWidth={0.75} />
          </Pattern>
        </Defs>
        <Rect width="100%" height="100%" fill={theme.color.bg} />
        <Rect width="100%" height="100%" fill="url(#grid)" />
      </Svg>
    </View>
  )
}
