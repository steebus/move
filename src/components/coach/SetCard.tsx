import { useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import type { Doc } from '../../../convex/_generated/dataModel'
import type { Targets } from '../../../convex/schema'
import { type LoggedSet, prefill } from '@/lib/rules'
import { Tick } from '@/components/ui/Hatch'
import { theme } from '@/theme'
import { NumberStepper } from './NumberStepper'
import type { SetValues } from './useCoach'

export const describeTarget = (t: Targets[keyof Targets], unit = '') =>
  !t ? '' : t.kind === 'failure' ? 'to failure' : t.kind === 'range' ? `${t.min}–${t.max}${unit}` : `${t.value}${unit}`

/**
 * Inputs for the exercise's tracked values, pre-filled from this session, progression, or the target. Filled once for
 * each `key`, as soon as there's something to go on, so history arriving late never overwrites what you've typed.
 */
export function useSetValues(exercise: Doc<'exercises'>, targets: Targets, last: LoggedSet[] | undefined, key: string, thisSession?: Omit<SetValues, 'toFailure'>, planned = false) {
  const [values, setValues] = useState<SetValues>({ toFailure: false })
  const filled = useRef<string>(undefined)
  useEffect(() => {
    if (filled.current === key || (!last && !thisSession)) return
    filled.current = key
    setValues(prefill(exercise.tracks, targets, last ?? [], thisSession, exercise.pattern, planned))
  }, [key, exercise, targets, last, thisSession, planned])
  return [values, setValues] as const
}

/** Width of a number in em, roughly: digits ~0.6, the decimal point much narrower. */
const ems = (v: number | undefined) => [...String(v ?? '00').padStart(2, '0')].reduce((n, c) => n + (c === '.' || c === ',' ? 0.35 : 0.62), 0)

export function SetInputs({ exercise, values, onChange, max }: { max: number; exercise: Doc<'exercises'>; values: SetValues; onChange: (v: SetValues) => void }) {
  const t = exercise.tracks
  const [w, setW] = useState(0)
  const shown = [
    t.includes('reps') && { key: 'reps', label: 'Reps', unit: '', step: 1 },
    t.includes('weight') && { key: 'weight', label: 'Weight', unit: 'kg', step: 2.5 },
    t.includes('time') && { key: 'seconds', label: 'Time', unit: 's', step: 5 },
    t.includes('distance') && { key: 'distance', label: 'Distance', unit: 'm', step: 5 },
  ].filter(Boolean) as { key: 'reps' | 'weight' | 'seconds' | 'distance'; label: string; unit: string; step: number }[]
  // One size for every numeral in the row (the comp draws 10 and 12.5 at the same height): the largest that fits the widest.
  const perRow = Math.min(shown.length, 2) || 1
  const cell = (w - theme.space.lg * (perRow - 1)) / perRow
  const size = w ? Math.max(36, Math.min(max, ...shown.map(s => cell / ems(values[s.key])))) : max
  return (
    <View style={{ gap: theme.space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.lg }} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {shown.map(s => (
          <NumberStepper key={s.key} big size={size} label={s.label} unit={s.unit || undefined} value={values[s.key]} step={s.step} onChange={v => onChange({ ...values, [s.key]: v })} />
        ))}
      </View>
      <FailureToggle on={values.toFailure} onChange={toFailure => onChange({ ...values, toFailure })} />
    </View>
  )
}

export function FailureToggle({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => onChange(!on)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, minHeight: 44, alignSelf: 'flex-start' }}>
      <View style={{ width: 26, height: 26, borderWidth: theme.rule + 0.5, borderColor: theme.color.line, alignItems: 'center', justifyContent: 'center' }}>
        {on && <Tick size={20} />}
      </View>
      <Text style={{ fontSize: 17, fontWeight: '500', color: on ? theme.color.red : theme.color.text }}>Taken to failure</Text>
    </Pressable>
  )
}
