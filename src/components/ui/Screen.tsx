import type { ReactNode } from 'react'
import { ScrollView, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useLayout } from '@/layout'
import { theme } from '@/theme'

/** Page shell: title row, scrolling body, content capped and centred on the unfolded screen. */
export function Screen({ title, right, children, edges = ['top'] }: {
  title?: string; right?: ReactNode; children: ReactNode; edges?: ('top' | 'bottom')[]
}) {
  const { maxContent } = useLayout()
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: theme.space.lg, gap: theme.space.lg, width: '100%', maxWidth: maxContent, alignSelf: 'center' }}>
        {title !== undefined && (
          <Animated.View entering={FadeInDown.springify()} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md }}>
            <Text style={{ fontSize: 30, fontWeight: '800', color: theme.color.text, flexShrink: 1 }}>{title}</Text>
            {right}
          </Animated.View>
        )}
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

export const cardStyle = { backgroundColor: theme.color.surface, borderRadius: theme.radius.lg, padding: theme.space.lg, gap: theme.space.sm } as const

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
