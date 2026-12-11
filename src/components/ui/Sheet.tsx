import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Paper } from '@/components/ui/Paper'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/**
 * A bottom sheet: a fresh page slides up over the log. Tap outside to close. The page is filled solid and runs
 * under the navigation bar (padded clear of it), so nothing behind shows through at the bottom, and it rides up
 * over the keyboard instead of being covered by it.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} navigationBarTranslucent statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
        <Pressable style={{ flex: 1, backgroundColor: theme.color.scrim }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={{ borderTopWidth: 3, borderColor: theme.color.line, backgroundColor: theme.color.bg, padding: theme.space.lg, paddingBottom: theme.space.lg + insets.bottom, maxHeight: '85%', overflow: 'hidden' }}>
          <Paper />
          <Text style={{ fontSize: 26, fontWeight: '700', marginBottom: theme.space.md }}>{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
