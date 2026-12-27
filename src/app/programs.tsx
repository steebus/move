import { useQuery } from 'convex/react'
import { View } from 'react-native'
import { api } from '../../convex/_generated/api'
import { Button } from '@/components/ui/Button'
import { Row } from '@/components/ui/Row'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { go } from '@/components/ui/Wipe'
import { slotAt } from '@/lib/program'
import { theme } from '@/theme'

/** Every program, the one you're on first. */
export default function Programs() {
  const all = useQuery(api.programs.list, {})
  return (
    <Screen title="Programs" edges={['bottom']} right={<Button kind="next" label="New program" onPress={() => go('/program/edit')} />}>
      {all === undefined && <Text style={{ color: theme.color.muted }}>Reading your programs…</Text>}
      {all?.length === 0 && (
        <Text style={{ color: theme.color.muted }}>
          A program is a few workouts done in order, round and round, for several weeks. The weights build up from what you log, lighter weeks are planned in, and it tells you when something stalls.
        </Text>
      )}
      {all?.map(p => {
        const done = p.position >= p.weeks * p.days.length
        return (
          <Row key={p._id} onPress={() => go({ pathname: '/program/[id]', params: { id: p._id } })} style={[cardStyle, { padding: theme.space.lg, gap: 2 }]}>
            {p.active && <Text style={{ fontSize: 14, fontWeight: '700', color: theme.color.accent }}>Current</Text>}
            <Text style={{ fontSize: 20, fontWeight: '700' }}>{p.name}</Text>
            <View><Text style={{ color: theme.color.muted }}>{done ? 'Finished' : `Week ${slotAt(p.position, p.days.length).week} of ${p.weeks}`} · {p.days.length} {p.days.length === 1 ? 'session' : 'sessions'} a week</Text></View>
          </Row>
        )
      })}
    </Screen>
  )
}
