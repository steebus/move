import { Feather } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { useLayout } from '@/layout'
import { theme } from '@/theme'

const icon = (name: ComponentProps<typeof Feather>['name']) => ({ color, size }: { color: unknown; size: number }) =>
  <Feather name={name} color={color as string} size={size} />

/**
 * Folded phone: tabs along the bottom, where the thumb is. Unfolded and on the web: a sidebar down the left,
 * the way a web app is laid out, so wide pages get their width back.
 */
export default function TabsLayout() {
  const { wide } = useLayout()
  return (
    <Tabs
      screenOptions={{
        headerShown: false, animation: 'shift',
        tabBarPosition: wide ? 'left' : 'bottom',
        tabBarVariant: 'uikit',
        tabBarLabelPosition: wide ? 'beside-icon' : 'below-icon',
        tabBarActiveTintColor: theme.color.text, tabBarInactiveTintColor: theme.color.muted,
        tabBarActiveBackgroundColor: wide ? theme.color.highlight : 'transparent',
        tabBarStyle: wide
          ? { backgroundColor: theme.color.shade, borderRightColor: theme.color.line, borderRightWidth: theme.rule, width: 200, paddingTop: theme.space.xl, elevation: 0 }
          : { backgroundColor: theme.color.bg, borderTopColor: theme.color.line, borderTopWidth: theme.rule, elevation: 0 },
        tabBarItemStyle: wide ? { justifyContent: 'flex-start', paddingHorizontal: theme.space.md, maxHeight: 52, borderRadius: theme.radius.sm, marginHorizontal: theme.space.sm } : undefined,
        tabBarLabelStyle: { fontFamily: theme.family.semibold, fontSize: wide ? 17 : 13 },
        sceneStyle: { backgroundColor: theme.color.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: icon('calendar') }} />
      <Tabs.Screen name="workouts" options={{ title: 'Workouts', tabBarIcon: icon('clipboard') }} />
      <Tabs.Screen name="exercises" options={{ title: 'Exercises', tabBarIcon: icon('list') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('clock') }} />
    </Tabs>
  )
}
