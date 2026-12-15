import Svg, { Path } from 'react-native-svg'
import { theme } from '@/theme'

/** A training-load fill, 1 light → 3 heavy. */
export const hatch = (level: 1 | 2 | 3) => theme.load[level]

/** A tick mark, drawn rather than typed. */
export function Tick({ size = 24, color = theme.color.accent }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M4.5 12.5 L9.5 17.5 L19.5 6.5" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
}
