import { useQuery } from 'convex/react'
import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Doc } from '../../../convex/_generated/dataModel'
import type { Targets } from '../../../convex/schema'
import { prefill } from '@/lib/rules'
import { Tick } from '@/components/ui/Hatch'
import { theme } from '@/theme'
import { NumberStepper } from './NumberStepper'
import type { SetValues } from './useCoach'

export const describeTarget = (t: Targets[keyof Targets], unit = '') =>
  !t ? '' : t.kind === 'failure' ? 'to failure' : t.kind === 'range' ? `${t.min}–${t.max}${unit}` : `${t.value}${unit}`

/** Inputs for the exercise's tracked values, pre-filled from this session, progression, or the target. */
export function useSetValues(exercise: Doc<'exercises'> | undefined, targets: Targets, startedAt: number, key: string, thisSession?: Omit<SetValues, 'toFailure'>, planned = false) {
  const last = useQuery(api.sessions.lastFor, exercise ? { exerciseId: exercise._id, before: startedAt } : 'skip')
  const [values, setValues] = useState<SetValues>({ toFailure: false })
  useEffect(() => {
    if (!exercise || last === undefined) return
    setValues(prefill(exercise.tracks, targets, last, thisSession, exercise.pattern, planned))
    // re-seed only when the exercise/position changes or history arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, exercise?._id, last === undefined])
  return [values, setValues] as const
}

/** Width of a number in em, roughly: digits ~0.6, the decimal point much narrower. */
const ems = (v: number | undefined) => [...String(v ?? '00').padStart(2, '0')].reduce((n, c) => n + (c === '.' || c === ',' ? 0.35 : 0.62), 0)

export function SetInputs({ exercise, values, onChange }: { exercise: Doc<'exercises'>; values: SetValues; onChange: (v: SetValues) => void }) {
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
  const size = w ? Math.max(40, Math.min(96, ...shown.map(s => (cell - (s.unit ? s.unit.length * 13 + 8 : 0)) / ems(values[s.key])))) : 58
  return (
    <View style={{ gap: theme.space.lg }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.lg }} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {shown.map(s => (
          <NumberStepper key={s.key} big size={size} label={s.label} unit={s.unit || undefined} value={values[s.key]} step={s.step} onChange={v => onChange({ ...values, [s.key]: v })} />
        ))}
      </View>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: values.toFailure }}
        onPress={() => onChange({ ...values, toFailure: !values.toFailure })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.md, minHeight: 48, alignSelf: 'flex-start' }}>
        <View style={{ width: 28, height: 28, borderWidth: theme.rule + 0.5, borderColor: theme.color.line, alignItems: 'center', justifyContent: 'center' }}>
          {values.toFailure && <Tick size={22} />}
        </View>
        <Text style={{ fontSize: 18, fontWeight: '500', color: values.toFailure ? theme.color.red : theme.color.text }}>Taken to failure</Text>
      </Pressable>
    </View>
  )
}
