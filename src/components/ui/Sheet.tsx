import type { ReactNode } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { Paper } from '@/components/ui/Paper'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/** A bottom sheet: a fresh page slides up over the log. Tap outside to close. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: theme.color.scrim }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      <View style={{ borderTopWidth: 3, borderColor: theme.color.line, padding: theme.space.lg, maxHeight: '80%', overflow: 'hidden' }}>
        <Paper />
        <Text style={{ fontSize: 26, fontWeight: '700', marginBottom: theme.space.md }}>{title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
      </View>
    </Modal>
  )
}
