import { useMutation } from 'convex/react'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/Button'
import { cardStyle } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import type { Suggestion } from '@/lib/adapt'
import { theme } from '@/theme'

/** Something the app noticed, why, and what it could do about it. Nothing changes until you pick one. */
export function SuggestionCard({ programId, suggestion: s }: { programId: Id<'programs'>; suggestion: Suggestion }) {
  const accept = useMutation(api.programs.accept)
  const dismiss = useMutation(api.programs.dismiss)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true); setFailed(false)
    try { await f() } catch { setFailed(true) }
    setBusy(false)
  }
  return (
    <View style={cardStyle}>
      <Text style={{ fontSize: 14, fontWeight: '700', color: theme.color.accent }}>Suggestion</Text>
      <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: '700' }}>{s.title}</Text>
      <Text style={{ fontSize: 16 }}>{s.why}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm, marginTop: theme.space.xs }}>
        {s.options.map((o, i) => (
          <Button key={o.label} kind={i ? 'secondary' : 'primary'} label={o.label} disabled={busy}
            onPress={() => void run(() => accept({ id: programId, option: o.change, label: `${s.title}: ${o.label.toLowerCase()}`, now: Date.now() }))} />
        ))}
        <Button kind="ghost" label="Not now" disabled={busy} onPress={() => void run(() => dismiss({ id: programId, key: s.key, now: Date.now() }))} />
      </View>
      {failed && <Text style={{ color: theme.color.danger }}>That didn't save. Try again.</Text>}
    </View>
  )
}
