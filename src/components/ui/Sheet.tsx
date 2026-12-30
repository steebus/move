import type { ReactNode } from 'react'
import { Feather } from '@expo/vector-icons'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Text } from '@/components/ui/Text'
import { useLayout } from '@/layout'
import { display, theme } from '@/theme'

/**
 * A bottom sheet over a dimmed scrim; tap outside to close. On a wide screen it centres as a card instead of
 * stretching edge to edge, as a `popup` does on any screen, with an X to close it. It runs under the navigation bar (padded clear of it) and rides up over the keyboard.
 */
export function Sheet({ open, onClose, title, popup, children }: { popup?: boolean; open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets()
  const layout = useLayout()
  const wide = layout.wide || popup
  return (
    <Modal visible={open} transparent animationType={wide ? 'fade' : 'slide'} onRequestClose={onClose} navigationBarTranslucent statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center', padding: popup ? theme.space.lg : 0 }}>
        <Pressable style={{ position: 'absolute', inset: 0, backgroundColor: theme.color.scrim } as never} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
        <View style={{
          width: '100%', maxWidth: wide ? 560 : undefined, backgroundColor: theme.color.surface, padding: theme.space.lg + 2,
          paddingBottom: theme.space.lg + 2 + (wide ? 0 : insets.bottom), maxHeight: '85%', overflow: 'hidden',
          borderTopLeftRadius: theme.radius.lg, borderTopRightRadius: theme.radius.lg,
          borderBottomLeftRadius: wide ? theme.radius.lg : 0, borderBottomRightRadius: wide ? theme.radius.lg : 0,
          boxShadow: '0px 12px 40px rgba(14,18,32,0.25)',
        }}>
          {!wide && <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: theme.color.line, marginTop: -8, marginBottom: theme.space.md }} />}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.space.sm, marginBottom: theme.space.sm }}>
            <Text accessibilityRole="header" style={[display(26), { flex: 1 }]}>{title}</Text>
            {popup && (
              <Pressable accessibilityRole="button" accessibilityLabel={`Close ${title}`} onPress={onClose}
                style={({ pressed }) => ({ width: 48, height: 48, marginTop: -8, marginRight: -12, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.soft : 'transparent' })}>
                <Feather name="x" size={24} color={theme.color.text} />
              </Pressable>
            )}
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}
