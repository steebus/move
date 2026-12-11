import { useQuery } from 'convex/react'
import { useEffect, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Doc } from '../../../convex/_generated/dataModel'
import type { Targets } from '../../../convex/schema'
import { suggest } from '@/lib/rules'
import { theme } from '@/theme'
import { NumberStepper } from './NumberStepper'
import type { SetValues } from './useCoach'

const targetValue = (t: Targets[keyof Targets]) => (t?.kind === 'value' ? t.value : t?.kind === 'range' ? t.min : undefined)
export const describeTarget = (t: Targets[keyof Targets], unit = '') =>
  !t ? '' : t.kind === 'failure' ? 'to failure' : t.kind === 'range' ? `${t.min}–${t.max}${unit}` : `${t.value}${unit}`

/** Inputs for the exercise's tracked values, pre-filled from progression, last time or the target. */
export function useSetValues(exercise: Doc<'exercises'> | undefined, targets: Targets, startedAt: number, key: string) {
  const last = useQuery(api.sessions.lastFor, exercise ? { exerciseId: exercise._id, before: startedAt } : 'skip')
  const [values, setValues] = useState<SetValues>({ toFailure: false })
  useEffect(() => {
    if (!exercise || last === undefined) return
    const s = suggest(last, targets.reps, exercise.pattern)
    const prev = last.at(-1)
    setValues({
      toFailure: targets.reps?.kind === 'failure' || targets.time?.kind === 'failure',
      reps: exercise.tracks.includes('reps') ? (s.reps ?? targetValue(targets.reps)) : undefined,
      weight: exercise.tracks.includes('weight') ? (s.weight ?? targetValue(targets.weight) ?? prev?.weight) : undefined,
      seconds: exercise.tracks.includes('time') ? (targetValue(targets.time) ?? prev?.seconds) : undefined,
      distance: exercise.tracks.includes('distance') ? (targetValue(targets.distance) ?? prev?.distance) : undefined,
    })
    // re-seed only when the exercise/position changes or history arrives
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, exercise?._id, last === undefined])
  return [values, setValues] as const
}

export function SetInputs({ exercise, values, onChange }: { exercise: Doc<'exercises'>; values: SetValues; onChange: (v: SetValues) => void }) {
  const t = exercise.tracks
  return (
    <View style={{ gap: theme.space.lg, alignItems: 'center' }}>
      {t.includes('reps') && <NumberStepper big label="Reps" value={values.reps} step={1} onChange={reps => onChange({ ...values, reps })} />}
      {t.includes('weight') && <NumberStepper big label="Weight" unit="kg" value={values.weight} step={2.5} onChange={weight => onChange({ ...values, weight })} />}
      {t.includes('time') && <NumberStepper label="Time" unit="seconds" value={values.seconds} step={5} onChange={seconds => onChange({ ...values, seconds })} />}
      {t.includes('distance') && <NumberStepper label="Distance" unit="m" value={values.distance} step={5} onChange={distance => onChange({ ...values, distance })} />}
      <Pressable
        accessibilityRole="switch"
        accessibilityState={{ checked: values.toFailure }}
        onPress={() => onChange({ ...values, toFailure: !values.toFailure })}
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, padding: theme.space.sm }}>
        <View style={{ width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: theme.color.accent, backgroundColor: values.toFailure ? theme.color.accent : 'transparent' }} />
        <Text style={{ fontSize: 16, color: theme.color.text }}>Taken to failure</Text>
      </Pressable>
    </View>
  )
}
