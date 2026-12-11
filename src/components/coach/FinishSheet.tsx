import { useState } from 'react'
import { Pressable, View } from 'react-native'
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
      {/* Five equal boxes that share the row, the face centred in each: a fixed width plus button padding clipped them. */}
      <View accessibilityRole="radiogroup" accessibilityLabel="How did that feel" style={{ flexDirection: 'row', gap: theme.space.sm, marginBottom: theme.space.lg }}>
        {FEELINGS.map((f, i) => {
          const on = feeling === i + 1
          return (
            <Pressable key={f} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`Feeling ${i + 1} of 5`} onPress={() => setFeeling(i + 1)}
              style={({ pressed }) => ({ flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, backgroundColor: on ? theme.color.text : pressed ? theme.color.highlight : 'transparent' })}>
              <Text style={{ fontSize: 30, lineHeight: 38, textAlign: 'center' }}>{f}</Text>
            </Pressable>
          )
        })}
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
