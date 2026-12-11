import Svg, { Defs, Line, Path, Pattern } from 'react-native-svg'
import { theme } from '@/theme'

/** Pencil hatching at three densities (1 light, 2 medium, 3 heavy); put inside an <Svg>, fill with url(#hatch-N). */
export function HatchDefs({ ink = theme.color.text, scale = 1 }: { ink?: string; scale?: number }) {
  const levels = [
    { id: 'hatch-1', gap: 8, w: 1.2, cross: false },
    { id: 'hatch-2', gap: 4.5, w: 1.5, cross: false },
    { id: 'hatch-3', gap: 2.6, w: 1.9, cross: true }, // near-solid graphite
  ]
  return (
    <Defs>
      {levels.map(l => (
        <Pattern key={l.id} id={l.id} width={l.gap * scale} height={l.gap * scale} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <Line x1={0} y1={0} x2={0} y2={l.gap * scale} stroke={ink} strokeWidth={l.w * scale} />
          {l.cross && <Line x1={0} y1={0} x2={l.gap * scale} y2={0} stroke={ink} strokeWidth={l.w * scale * 0.8} />}
        </Pattern>
      ))}
    </Defs>
  )
}
export const hatch = (level: 1 | 2 | 3) => `url(#hatch-${level})`

/** A pencil tick, drawn rather than typed. */
export function Tick({ size = 24, color = theme.color.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M3.5 13.2 C6 15 7.6 17 9.2 19.6 C12.4 12.6 16 7.4 21 3.6" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  )
}
