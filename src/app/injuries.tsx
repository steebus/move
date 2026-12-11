import { useQuery } from 'convex/react'
import { router } from 'expo-router'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { BodyMap } from '@/components/body/BodyMap'
import { Button } from '@/components/ui/Button'
import { Row } from '@/components/ui/Row'
import { Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { AREA_LABELS, type Area, SEVERITY, SICK_SEVERITY } from '@/lib/muscles'
import { theme } from '@/theme'

/** Every injury, current ones first, with the current ones ringed in red on the body. */
export default function Injuries() {
  const all = useQuery(api.injuries.list, {})
  const active = (all ?? []).filter(i => !i.resolvedOn)
  const hurt = active.filter(i => i.kind !== 'sickness')
  const healed = (all ?? []).filter(i => i.resolvedOn)
  const row = (i: NonNullable<typeof all>[number]) => (
    <Row key={i._id} onPress={() => router.push({ pathname: '/injury/edit', params: { id: i._id } })} style={{ borderBottomWidth: theme.rule / 2, borderColor: theme.color.line, paddingHorizontal: theme.space.sm }}>
      <Text style={{ fontSize: 19, fontWeight: '600', color: i.resolvedOn ? theme.color.text : theme.color.red }}>
        {i.kind === 'sickness' ? `Sick${i.note ? `: ${i.note}` : ''} · ${SICK_SEVERITY[i.severity]}` : `${AREA_LABELS[i.muscle as Area] ?? i.muscle}${i.side !== 'both' ? ` (${i.side})` : ''} · ${SEVERITY[i.severity]}`}
      </Text>
      <Text style={{ fontSize: 15, color: theme.color.muted }}>{i.startedOn}{i.resolvedOn ? ` to ${i.resolvedOn}` : ', ongoing'}{i.note && i.kind !== 'sickness' ? ` · ${i.note}` : ''}</Text>
    </Row>
  )
  return (
    <Screen title="Injuries & sickness" edges={['bottom']} right={<Button kind="next" label="Log one" onPress={() => router.push('/injury/edit')} />}>
      {all === undefined && <Text style={{ fontSize: 17, color: theme.color.muted }}>Reading your log…</Text>}
      {hurt.length > 0 && <BodyMap mode="show" primary={[]} secondary={[]} injured={hurt} scale={0.8} />}
      <View>
        <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '700', marginBottom: theme.space.sm }}>Current</Text>
        {all && active.length === 0 && <Text style={{ fontSize: 17, color: theme.color.muted }}>Nothing hurting, not sick. Good.</Text>}
        {active.map(row)}
      </View>
      {healed.length > 0 && (
        <View>
          <Text accessibilityRole="header" style={{ fontSize: 24, fontWeight: '700', marginBottom: theme.space.sm }}>Past</Text>
          {healed.map(row)}
        </View>
      )}
    </Screen>
  )
}
