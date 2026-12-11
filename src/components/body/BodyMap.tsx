import { useEffect } from 'react'
import { View } from 'react-native'
import type { BodyPart } from 'react-native-body-highlighter'
import { bodyBack } from 'react-native-body-highlighter/dist/assets/bodyBack'
import { bodyFront } from 'react-native-body-highlighter/dist/assets/bodyFront'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import Svg, { G, Path } from 'react-native-svg'
import { HatchDefs, hatch } from '@/components/ui/Hatch'
import type { Level } from '@/lib/heat'
import { type Muscle, MUSCLE_LABELS, MUSCLES } from '@/lib/muscles'
import { durations, useMotion } from '@/motion'
import { theme } from '@/theme'

type HeatProps = { mode: 'heat'; levels: Partial<Record<string, Level>>; scale?: number }
type PickProps = {
  mode: 'pick'
  primary: string[]
  secondary: string[]
  onChange: (primary: string[], secondary: string[]) => void
  scale?: number
}
type ShowProps = { mode: 'show'; primary: string[]; secondary: string[]; scale?: number }

const isMuscle = (s?: string): s is Muscle => !!s && (MUSCLES as readonly string[]).includes(s)
const SIDES = [
  { side: 'front', parts: bodyFront as BodyPart[], viewBox: '0 0 724 1448' },
  { side: 'back', parts: bodyBack as BodyPart[], viewBox: '724 0 724 1448' },
] as const

/**
 * Front and back figures drawn in pencil. Heat: muscles hatched lighter to heavier with the sets done.
 * Pick/show: primary muscles hatched heavy, secondary light.
 */
export function BodyMap(props: HeatProps | PickProps | ShowProps) {
  const { reduce } = useMotion()
  const scale = props.scale ?? 0.8

  const levelOf = (m: string): 0 | 1 | 2 | 3 => {
    if (props.mode === 'heat') return (props.levels[m] ?? 0) as 0 | 1 | 2 | 3
    return props.primary.includes(m) ? 3 : props.secondary.includes(m) ? 1 : 0
  }

  // Hatching pencils in: a soft fade + settle whenever the data changes.
  const key = props.mode === 'heat' ? JSON.stringify(props.levels) : JSON.stringify([props.primary, props.secondary])
  const appear = useSharedValue(reduce ? 1 : 0)
  useEffect(() => {
    if (reduce) return
    appear.value = 0
    appear.value = withTiming(1, { duration: durations.slow })
  }, [key, reduce, appear])
  const fade = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * appear.value }))

  // Tap cycles a muscle: none → primary → secondary → none.
  const press = (m: string) => {
    if (props.mode !== 'pick' || !isMuscle(m)) return
    const { primary, secondary, onChange } = props
    if (primary.includes(m)) onChange(primary.filter(x => x !== m), [...secondary, m])
    else if (secondary.includes(m)) onChange(primary, secondary.filter(x => x !== m))
    else onChange([...primary, m], secondary)
  }

  const describe = () => {
    const by = (l: number) => MUSCLES.filter(m => levelOf(m) === l).map(m => MUSCLE_LABELS[m])
    if (props.mode === 'heat') {
      const parts = [[3, 'heavy'], [2, 'medium'], [1, 'light']].map(([l, w]) => by(l as number).length ? `${w}: ${by(l as number).join(', ')}` : '').filter(Boolean)
      return parts.length ? `Muscles trained, ${parts.join('; ')}` : 'No muscles trained yet'
    }
    return `Primary: ${by(3).join(', ') || 'none'}. Secondary: ${by(1).join(', ') || 'none'}`
  }

  return (
    <Animated.View
      accessible={props.mode !== 'pick'}
      accessibilityRole="image"
      accessibilityLabel={describe()}
      style={[{ flexDirection: 'row', justifyContent: 'center', gap: theme.space.md }, fade]}>
      {SIDES.map(({ side, parts, viewBox }) => (
        <View key={side}>
          <Svg viewBox={viewBox} width={200 * scale} height={400 * scale}>
            {/* The figure's viewBox is ~4× its drawn size, so the hatch is scaled up to stay pencil-weight. */}
            <HatchDefs scale={724 / (200 * scale)} />
            {parts.filter(p => p.slug !== 'hair').map(p => {
              const level = isMuscle(p.slug) ? levelOf(p.slug) : 0
              const fill = level ? hatch(level) : theme.color.bg
              const paths = [...(p.path?.common ?? []), ...(p.path?.left ?? []), ...(p.path?.right ?? [])]
              return (
                <G key={p.slug} onPress={props.mode === 'pick' && isMuscle(p.slug) ? () => press(p.slug!) : undefined}>
                  {paths.map((d, i) => (
                    <Path key={i} d={d} fill={fill} stroke={theme.color.text} strokeWidth={0.9 * (724 / (200 * scale))} strokeLinejoin="round" />
                  ))}
                </G>
              )
            })}
          </Svg>
        </View>
      ))}
    </Animated.View>
  )
}
