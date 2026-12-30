import { MaterialCommunityIcons } from '@expo/vector-icons'
import { useQuery } from 'convex/react'
import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Block } from '../../../convex/schema'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { equipmentFor } from '@/lib/equipment'
import { BAR_KG } from '@/lib/rules.constants'
import { theme } from '@/theme'

type Props = { name: string; blocks: Block[]; planned?: boolean } // planned: a program session, whose own weights win

/** Opens the list of what to set up for a workout. `compact` is just an icon, for cards. */
export function EquipmentButton({ name, blocks, planned, compact }: Props & { compact?: boolean }) {
  const [open, setOpen] = useState(false)
  if (!blocks.some(b => b.exercises.length)) return null
  return (
    <>
      {compact ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`Equipment for ${name}`} onPress={() => setOpen(true)}
          style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.soft : 'transparent' })}>
          <MaterialCommunityIcons name="dumbbell" size={22} color={theme.color.muted} />
        </Pressable>
      ) : <Button kind="secondary" label="Equipment" onPress={() => setOpen(true)} />}
      {open && (
        <Sheet popup open onClose={() => setOpen(false)} title="Equipment">
          <EquipmentList name={name} blocks={blocks} planned={planned} />
        </Sheet>
      )}
    </>
  )
}

function EquipmentList({ name, blocks, planned }: Props) {
  const [before] = useState(() => Date.now())
  const ids = useMemo(() => [...new Set(blocks.flatMap(b => b.exercises.map(e => e.exerciseId)))], [blocks])
  const exercises = useQuery(api.exercises.many, { ids })
  const last = useQuery(api.sessions.lastForMany, { exerciseIds: ids, before })
  if (!exercises || !last) return <Text style={{ color: theme.color.muted }}>Working out your weights…</Text>
  const byId = new Map(exercises.map(e => [e._id as string, e]))
  const kits = equipmentFor(blocks, id => byId.get(id), last, planned)
  const bar = kits.some(k => /^(Barbell|EZ bar)/.test(k.name) && k.lines.some(l => l.detail))
  return (
    <View style={{ gap: theme.space.md }}>
      {!!name && <Text style={{ color: theme.color.muted }}>{name}</Text>}
      {kits.length === 0 && <Text>Nothing to set up. It's all bodyweight.</Text>}
      {kits.map(k => (
        <View key={k.name} style={{ gap: 4, borderTopWidth: theme.rule, borderColor: theme.color.line, paddingTop: theme.space.md }}>
          <Text style={{ fontSize: 18, fontWeight: '700' }}>{k.name}</Text>
          {k.lines.map(l => (
            <View key={`${l.load} ${l.uses[0]}`}>
              {l.load && <Text style={{ fontWeight: '600', color: theme.color.accent, fontVariant: ['tabular-nums'] }}>{l.load}{l.detail ? ` · ${l.detail}` : ''}</Text>}
              <Text style={{ fontSize: 15, color: theme.color.muted }}>{l.uses.join(', ')}</Text>
            </View>
          ))}
        </View>
      ))}
      {bar && <Text style={{ fontSize: 14, color: theme.color.muted }}>Bar weights include the bar: {BAR_KG.barbell} kg, or {BAR_KG.ez} kg for an EZ bar.</Text>}
    </View>
  )
}
