import { useState } from 'react'
import { View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
import { Button } from '@/components/ui/Button'
import { Sheet } from '@/components/ui/Sheet'
import { theme } from '@/theme'

const FEELINGS = ['😫', '😕', '😐', '🙂', '🤩']

export function FinishSheet({ open, onClose, onFinish }: { open: boolean; onClose: () => void; onFinish: (feeling: number, note: string) => Promise<void> }) {
  const [feeling, setFeeling] = useState(4)
  const [note, setNote] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  return (
    <Sheet open={open} onClose={onClose} title="How did that feel?">
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: theme.space.lg }}>
        {FEELINGS.map((f, i) => (
          <Button key={f} kind={feeling === i + 1 ? 'primary' : 'secondary'} size="lg" onPress={() => setFeeling(i + 1)} accessibilityLabel={`Feeling ${i + 1} of 5`} style={{ width: 60 }}>
            <Text style={{ fontSize: 26 }}>{f}</Text>
          </Button>
        ))}
      </View>
      <TextInput
        value={note} onChangeText={setNote} placeholder="Note (optional)" multiline
        style={{ borderWidth: 1, borderColor: theme.color.line, borderRadius: theme.radius.md, padding: theme.space.md, minHeight: 80, fontSize: 16, marginBottom: theme.space.lg }}
      />
      {error ? <Text style={{ color: theme.color.danger, marginBottom: theme.space.md }}>{error}</Text> : null}
      <Button
        size="xl" label={busy ? 'Saving…' : 'Finish workout'} disabled={busy}
        onPress={async () => {
          setBusy(true); setError(undefined)
          try { await onFinish(feeling, note) } catch (e) { setError(e instanceof Error ? e.message : 'Could not finish.') } finally { setBusy(false) }
        }}
      />
    </Sheet>
  )
}
