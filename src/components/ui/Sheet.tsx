import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '@/components/ui/Text'
import { useLayout } from '@/layout'
import { display, theme } from '@/theme'

/**
 * A bottom sheet over a dimmed scrim; tap outside to close. On a wide screen it centres as a card instead of
 * stretching edge to edge. It runs under the navigation bar (padded clear of it) and rides up over the keyboard.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const { wide } = useLayout()
  return (
    <Modal visible={open} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose} navigationBarTranslucent statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' }}>
        <Pressable style={{ position: 'absolute', inset: 0, backgroundColor: theme.color.scrim } as never} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={{
          width: '100%', maxWidth: wide ? 560 : undefined, backgroundColor: theme.color.surface, padding: theme.space.xl,
          paddingBottom: theme.space.xl + (wide ? 0 : insets.bottom), maxHeight: '85%', overflow: 'hidden',
          borderTopLeftRadius: theme.radius.lg, borderTopRightRadius: theme.radius.lg,
          borderBottomLeftRadius: wide ? theme.radius.lg : 0, borderBottomRightRadius: wide ? theme.radius.lg : 0,
          boxShadow: '0px 12px 40px rgba(14,18,32,0.25)',
        }}>
          {!wide && <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: theme.color.line, marginTop: -8, marginBottom: theme.space.md }} />}
          <Text accessibilityRole="header" style={[display(30), { marginBottom: theme.space.md }]}>{title}</Text>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
