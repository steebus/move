import { Feather } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { type ComponentProps, useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { useLayout } from '@/layout'
import { display, theme } from '@/theme'

type BarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

const icon = (name: ComponentProps<typeof Feather>['name']) => ({ color, size }: { color: unknown; size: number }) =>
  <Feather name={name} color={color as string} size={size} />

/** Web, wide: a cobalt bar across the top with the wordmark and the sections, so pages get the full width back. */
function TopBar({ state, descriptors, navigateToTab }: BarProps) {
  const { maxContent } = useLayout()
  return (
    <View accessibilityRole="tablist" style={{ backgroundColor: theme.color.accent }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.xl, width: '100%', maxWidth: maxContent, alignSelf: 'center', paddingHorizontal: theme.space.xxl, height: 64 }}>
        <Text style={[display(30), { color: theme.color.accentText, letterSpacing: 1.5 }]}>Move</Text>
        <View style={{ flexDirection: 'row', gap: theme.space.xs, flex: 1 }}>
          {state.routes.map((r, i) => <TopTab key={r.key} label={descriptors[r.key].options.title ?? r.name} on={i === state.index} onPress={() => navigateToTab(r.key)} />)}
        </View>
      </View>
    </View>
  )
}

function TopTab({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const [hover, setHover] = useState(false)
  return (
    <Pressable accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}
      style={{ height: 40, paddingHorizontal: 16, justifyContent: 'center', borderRadius: theme.radius.pill, backgroundColor: on ? theme.color.accentText : hover ? 'rgba(255,255,255,0.14)' : 'transparent' }}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: on ? theme.color.accent : theme.color.accentText }}>{label}</Text>
    </Pressable>
  )
}

/**
 * Folded phone: a Material navigation bar along the bottom, where the thumb is. Unfolded phone: a rail down the
 * left. Web, wide: a horizontal bar across the top.
 */
export default function TabsLayout() {
  const { wide } = useLayout()
  const top = wide && Platform.OS === 'web'
  return (
    <Tabs
      tabBar={top ? props => <TopBar {...props} /> : undefined}
      screenOptions={{
        headerShown: false, animation: 'shift',
        tabBarPosition: top ? 'top' : wide ? 'left' : 'bottom',
        tabBarVariant: wide ? 'material' : 'uikit',
        tabBarLabelPosition: 'below-icon',
        tabBarActiveTintColor: theme.color.accent, tabBarInactiveTintColor: theme.color.muted,
        tabBarActiveBackgroundColor: 'transparent',
        tabBarStyle: wide
          ? { backgroundColor: theme.color.surface, borderRightColor: theme.color.line, borderRightWidth: 1, width: 96, paddingTop: theme.space.xl, elevation: 0 }
          : { backgroundColor: theme.color.surface, borderTopColor: theme.color.line, borderTopWidth: 1, elevation: 0, height: 72, paddingTop: 6 },
        tabBarLabelStyle: { fontFamily: theme.family.semibold, fontSize: 12 },
        sceneStyle: { backgroundColor: theme.color.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="workouts" options={{ title: 'Workouts', tabBarIcon: icon('zap') }} />
      <Tabs.Screen name="exercises" options={{ title: 'Exercises', tabBarIcon: icon('list') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('clock') }} />
    </Tabs>
  )
}
