import { useEffect } from 'react'
import { View } from 'react-native'
import Body, { type ExtendedBodyPart, type Slug } from 'react-native-body-highlighter'
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'
import type { Level } from '@/lib/heat'
import { type Muscle, MUSCLES } from '@/lib/muscles'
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

const HEAT = theme.color.heat.slice(1) // levels 1–3
const PICK = [theme.color.accent, theme.color.heat[1]] // 1 = primary, 2 = secondary
const NOT_MUSCLES: Slug[] = ['hair', 'head', 'hands', 'feet', 'knees', 'ankles']
const isMuscle = (s?: string): s is Muscle => !!s && (MUSCLES as readonly string[]).includes(s)

export function BodyMap(props: HeatProps | PickProps | ShowProps) {
  const { reduce } = useMotion()
  const scale = props.scale ?? 0.8

  let data: ExtendedBodyPart[]
  let colors: readonly string[]
  if (props.mode === 'heat') {
    data = Object.entries(props.levels).filter(([m, l]) => isMuscle(m) && l).map(([m, l]) => ({ slug: m as Slug, intensity: l }))
    colors = HEAT
  } else {
    data = [
      ...props.primary.filter(isMuscle).map(m => ({ slug: m as Slug, intensity: 1 })),
      ...props.secondary.filter(isMuscle).map(m => ({ slug: m as Slug, intensity: 2 })),
    ]
    colors = PICK
  }

  // Muscles fill in: a soft fade + settle whenever the data changes.
  const key = JSON.stringify(data)
  const appear = useSharedValue(reduce ? 1 : 0)
  useEffect(() => {
    if (reduce) return
    appear.value = 0
    appear.value = withTiming(1, { duration: durations.slow })
  }, [key, reduce, appear])
  const fill = useAnimatedStyle(() => ({ opacity: 0.35 + 0.65 * appear.value, transform: [{ scale: 0.98 + 0.02 * appear.value }] }))

  // Tap cycles a muscle: none → primary → secondary → none.
  const onPress =
    props.mode === 'pick'
      ? (part: ExtendedBodyPart) => {
          const m = part.slug
          if (!isMuscle(m)) return
          const { primary, secondary, onChange } = props
          if (primary.includes(m)) onChange(primary.filter(x => x !== m), [...secondary, m])
          else if (secondary.includes(m)) onChange(primary, secondary.filter(x => x !== m))
          else onChange([...primary, m], secondary)
        }
      : undefined

  return (
    <Animated.View style={[{ flexDirection: 'row', justifyContent: 'center', gap: theme.space.sm }, fill]}>
      {(['front', 'back'] as const).map(side => (
        <View key={side}>
          <Body
            data={data}
            colors={colors}
            side={side}
            scale={scale}
            border="none"
            defaultFill={theme.color.line}
            hiddenParts={['hair']}
            disabledParts={props.mode === 'pick' ? NOT_MUSCLES : undefined}
            onBodyPartPress={onPress}
          />
        </View>
      ))}
    </Animated.View>
  )
}
