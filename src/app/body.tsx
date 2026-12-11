import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { ProgressChart } from '@/components/exercise/ProgressChart'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { Field } from '@/components/ui/Field'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { BODY_KINDS } from '@/lib/body'
import { dayKey } from '@/lib/calendar'
import { theme } from '@/theme'

/** Body weight and measurements: log today's, see the trend. One entry per kind per day; logging again replaces it. */
export default function Body() {
  const [kind, setKind] = useState<(typeof BODY_KINDS)[number]['key']>('weight')
  const k = BODY_KINDS.find(x => x.key === kind)!
  const list = useQuery(api.body.list, { kind })
  const record = useMutation(api.body.record)
  const remove = useMutation(api.body.remove)
  const [value, setValue] = useState('')
  const [date, setDate] = useState(dayKey(new Date()))
  const n = Number(value.replace(',', '.'))
  const valid = n > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date)
  const points = (list ?? []).map(m => ({ at: new Date(`${m.date}T12:00`).getTime(), value: m.value }))
  const latest = list?.at(-1)

  return (
    <Screen title="Body" edges={['bottom']}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {BODY_KINDS.map(x => <Chip key={x.key} label={x.label} selected={kind === x.key} onPress={() => { setKind(x.key); setValue('') }} />)}
      </View>
      <View style={{ gap: theme.space.sm, backgroundColor: theme.color.shade, padding: theme.space.lg, borderWidth: theme.rule, borderColor: theme.color.line }}>
        <View style={{ flexDirection: 'row', gap: theme.space.md, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <View style={{ width: 140 }}><Field label={`${k.label} (${k.unit})`} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={latest ? String(latest.value) : ''} /></View>
          <View style={{ width: 150 }}><Field label="Day" value={date} onChangeText={setDate} /></View>
          <Button kind="next" label="Log it" disabled={!valid} onPress={() => { void record({ kind, date, value: n }); setValue('') }} />
        </View>
      </View>
      {list === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {list?.length === 1 && <Text style={{ fontSize: 17, color: theme.color.muted }}>One entry so far. The trend draws from the second.</Text>}
      <ProgressChart points={points} label={k.label} unit={k.unit} ringBest={false} />
      <View>
        {[...(list ?? [])].reverse().slice(0, 30).map(m => (
          <View key={m._id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
            <Text style={{ fontSize: 16, flex: 1 }}>{new Date(`${m.date}T12:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</Text>
            <Text style={{ fontSize: 18, fontWeight: '700', fontVariant: ['tabular-nums'], marginRight: theme.space.sm }}>{m.value} {k.unit}</Text>
            <Button kind="ghost" label="✕" accessibilityLabel={`Delete ${m.date}`} onPress={() => void remove({ id: m._id })} />
          </View>
        ))}
      </View>
    </Screen>
  )
}
