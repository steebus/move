import { Feather } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import type { ComponentProps } from 'react'
import { theme } from '@/theme'

const icon = (name: ComponentProps<typeof Feather>['name']) => ({ color, size }: { color: unknown; size: number }) =>
  <Feather name={name} color={color as string} size={size} />

/** Pencil-line icons and lettered labels; the current tab is inked and underlined, the rest light pencil. */
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false, animation: 'shift',
        tabBarActiveTintColor: theme.color.text, tabBarInactiveTintColor: theme.color.muted,
        tabBarStyle: { backgroundColor: theme.color.bg, borderTopColor: theme.color.line, borderTopWidth: theme.rule, elevation: 0 },
        tabBarLabelStyle: { fontFamily: theme.family.semibold, fontSize: 13 },
        sceneStyle: { backgroundColor: theme.color.bg },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="workouts" options={{ title: 'Workouts', tabBarIcon: icon('clipboard') }} />
      <Tabs.Screen name="exercises" options={{ title: 'Exercises', tabBarIcon: icon('list') }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: icon('clock') }} />
    </Tabs>
  )
}
