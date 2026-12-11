import type { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Paper } from '@/components/ui/Paper'
import { useLayout } from '@/layout'
import { theme } from '@/theme'

/** Page shell: title row, scrolling body, content capped and centred on the unfolded screen. */
export function Screen({ title, right, children, edges = ['top'] }: {
  title?: string; right?: ReactNode; children: ReactNode; edges?: ('top' | 'bottom')[]
}) {
  const { maxContent } = useLayout()
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <Paper />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: theme.space.lg, gap: theme.space.lg, width: '100%', maxWidth: maxContent, alignSelf: 'center' }}>
        {title !== undefined && (
          <Animated.View entering={FadeInDown.springify()} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md }}>
            {/* The title never breaks mid-word: buttons drop under it when both don't fit. */}
            <Text accessibilityRole="header" style={{ fontSize: 40, fontWeight: '700', flexShrink: 0, maxWidth: '100%' }}>{title}</Text>
            {right}
          </Animated.View>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

/** A box ruled on the page: no fill, no shadow, just the pencil edge. */
export const cardStyle = { borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: theme.space.lg, gap: theme.space.sm } as const

/** Lays children out in one column folded, two unfolded. */
export function Columns({ children }: { children: ReactNode[] }) {
  const { columns } = useLayout()
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
      {children.map((c, i) => (
        <View key={i} style={{ width: columns === 2 ? '48.8%' : '100%' }}>{c}</View>
      ))}
    </View>
  )
}
