import { useMemo, useState } from 'react'
import { Row } from '@/components/ui/Row'
import { Sheet } from '@/components/ui/Sheet'
import { Text, TextInput } from '@/components/ui/Text'
import { searchAnimations } from '@/lib/animations'
import { theme } from '@/theme'

const SHOWN = 40

/** Pick any of the catalogue's animations for an exercise. The likeliest by name come first. */
export function AnimationPicker({ open, onClose, name, current, onPick }: {
  open: boolean; onClose: () => void; name: string; current?: string; onPick: (id: string | undefined) => void
}) {
  const [q, setQ] = useState('')
  const found = useMemo(() => (open ? searchAnimations(q, name) : []), [open, q, name])
  const pick = (id: string | undefined) => { onPick(id); setQ(''); onClose() }
  return (
    <Sheet open={open} onClose={onClose} title="Pick an animation">
      <TextInput value={q} onChangeText={setQ} placeholder="Search 680 exercises" accessibilityLabel="Search animations"
        style={{ borderRadius: theme.radius.pill, paddingHorizontal: theme.space.lg + 4, fontSize: 17, minHeight: 48, borderWidth: 1, borderColor: theme.color.line, backgroundColor: theme.color.field, marginBottom: theme.space.sm }} />
      {current && <Row onPress={() => pick(undefined)}><Text style={{ fontSize: 17, color: theme.color.accent, fontWeight: '600' }}>Go back to the match by name</Text></Row>}
      {found.length === 0 && <Text style={{ color: theme.color.muted }}>Nothing matches.</Text>}
      {found.slice(0, SHOWN).map(a => (
        <Row key={a.id} onPress={() => pick(a.id)} style={{ paddingHorizontal: theme.space.xs, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
          <Text style={{ fontSize: 17, fontWeight: a.id === current ? '800' : '500' }}>{a.name}</Text>
        </Row>
      ))}
      {found.length > SHOWN && <Text style={{ color: theme.color.muted, paddingVertical: theme.space.md }}>{found.length - SHOWN} more. Search to narrow them down.</Text>}
    </Sheet>
  )
}
