import { useState } from 'react'
import { View } from 'react-native'
import { Button } from '@/components/ui/Button'
import type { SetValues } from '@/lib/rules'
import { theme } from '@/theme'
import { NumberStepper } from './NumberStepper'
import { FailureToggle } from './SetCard'

const FIELDS = [['reps', 'Reps', '', 1], ['weight', 'Weight', 'kg', 2.5], ['seconds', 'Time', 's', 5], ['distance', 'Distance', 'm', 5]] as const

/** Changes a logged set: its numbers, and whether it was taken to failure. */
export function SetEditor({ set, onSave, onAnother, onDelete }: {
  set: SetValues; onSave: (v: SetValues) => void; onAnother?: () => void; onDelete?: () => void
}) {
  const [v, setV] = useState<SetValues>({ reps: set.reps, weight: set.weight, seconds: set.seconds, distance: set.distance, toFailure: set.toFailure })
  return (
    <View style={{ gap: theme.space.sm, paddingVertical: theme.space.sm }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
        {FIELDS.filter(([k]) => set[k] !== undefined).map(([k, label, unit, step]) => (
          <NumberStepper key={k} label={label} unit={unit || undefined} step={step} value={v[k]} onChange={n => setV({ ...v, [k]: n })} />
        ))}
      </View>
      <FailureToggle on={v.toFailure} onChange={toFailure => setV({ ...v, toFailure })} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
        {/* A number left blank keeps what it was. */}
        <Button label="Save" onPress={() => onSave(Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x ?? set[k as keyof SetValues]]).filter(([, x]) => x !== undefined)) as SetValues)} />
        {onAnother && <Button kind="secondary" label="Add another" onPress={onAnother} />}
        {onDelete && <Button kind="danger" label="Delete" onPress={onDelete} />}
      </View>
    </View>
  )
}
