import { Children, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import Animated from 'react-native-reanimated'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Paper } from '@/components/ui/Paper'
import { useLayout } from '@/layout'
import { enter } from '@/motion'
import { display, theme } from '@/theme'

/** Page shell: title row, scrolling body, content capped and centred on the unfolded screen. */
export function Screen({ title, right, children, overlay, edges = ['top'] }: {
  title?: string; right?: ReactNode; children: ReactNode; overlay?: ReactNode; edges?: ('top' | 'bottom')[]
}) {
  const { maxContent, wide } = useLayout()
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <Paper />
      {/* The page shrinks above the keyboard (Android draws edge to edge, so the window itself doesn't resize). */}
      <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: wide ? theme.space.xl : theme.space.lg, paddingTop: wide ? theme.space.xl : theme.space.md, paddingBottom: theme.space.xxl * 1.5, gap: theme.space.lg, width: '100%', maxWidth: maxContent, alignSelf: 'center' }}>
        {title !== undefined && (
          <Animated.View entering={enter.item()} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: theme.space.md }}>
            {/* The title never breaks mid-word: buttons drop under it when both don't fit. */}
            <Text accessibilityRole="header" style={[display(wide ? 42 : 34), { flexShrink: 1, maxWidth: '100%' }]}>{title}</Text>
            {right}
          </Animated.View>
        )}
        {/* The page's pieces flow in one after another, under and after the wipe. */}
        {Children.toArray(children).map((c, i) => <Animated.View key={(c as { key?: string }).key ?? i} entering={enter.item(i + 1)} style={{ gap: theme.space.lg }}>{c}</Animated.View>)}
      </ScrollView>
      </KeyboardAvoidingView>
      {overlay}
    </SafeAreaView>
  )
}

/** A white card lifted just off the floor. */
export const cardStyle = { backgroundColor: theme.color.surface, borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.md, padding: 14, gap: 6, boxShadow: theme.lift } as const

/** Lays children out in one column folded, two unfolded (paired into rows, so an odd last card keeps its width). */
export function Columns({ children }: { children: ReactNode[] }) {
  const { columns } = useLayout()
  const rows: ReactNode[][] = []
  children.forEach((c, i) => (i % columns ? rows.at(-1)!.push(c) : rows.push([c])))
  return (
    <View style={{ gap: 10 }}>
      {rows.map((r, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'stretch' }}>
          {Array.from({ length: columns }, (_, j) => <View key={j} style={{ flex: 1, minWidth: 0 }}>{r[j]}</View>)}
        </View>
      ))}
    </View>
  )
}
