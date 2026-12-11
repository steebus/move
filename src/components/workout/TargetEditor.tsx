import { View } from 'react-native'
import { Text } from '@/components/ui/Text'
import type { Target } from '../../../convex/schema'
import { NumberInput } from '@/components/ui/NumberInput'
import { Segmented } from '@/components/ui/Segmented'
import { theme } from '@/theme'

type Mode = 'none' | 'value' | 'range' | 'failure'

/**
 * One target, stacked: what it is, how it's set (any / exactly / a range / to failure), then the numbers.
 * Failure is offered only where it makes sense: reps and time.
 */
export function TargetEditor({ label, unit, target, onChange, allowFailure, decimal }: {
  label: string; unit: string; target?: Target; onChange: (t?: Target) => void; allowFailure: boolean; decimal?: boolean
}) {
  const mode: Mode = target?.kind ?? 'none'
  const modes = [['none', 'Any'], ['value', 'Exact'], ['range', 'Range'], ...(allowFailure ? [['failure', 'Failure'] as const] : [])] as const
  const set = (m: Mode) => onChange(
    m === 'none' ? undefined : m === 'failure' ? { kind: 'failure' }
      : m === 'value' ? { kind: 'value', value: target?.kind === 'range' ? target.min : target?.kind === 'value' ? target.value : 10 }
        : { kind: 'range', min: target?.kind === 'value' ? target.value : 8, max: target?.kind === 'value' ? target.value + 4 : 12 })
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 16, fontWeight: '700' }}>{label}</Text>
      <Segmented label={label} options={modes} value={mode} onChange={set} />
      {(target?.kind === 'value' || target?.kind === 'range') && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
          {target.kind === 'value' ? (
            <NumberInput label={`${label} target`} unit={unit} decimal={decimal} value={target.value} onChange={value => onChange({ kind: 'value', value })} />
          ) : (
            <>
              <NumberInput label={`${label} from`} decimal={decimal} value={target.min} onChange={min => onChange({ ...target, min })} />
              <Text style={{ fontSize: 17, color: theme.color.muted }}>to</Text>
              <NumberInput label={`${label} to`} unit={unit} decimal={decimal} value={target.max} onChange={max => onChange({ ...target, max })} />
            </>
          )}
        </View>
      )}
    </View>
  )
}
