import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { ConvexReactClient } from 'convex/react'
import { Stack } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AuthGate } from '@/components/auth/AuthGate'
import { theme } from '@/theme'

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, { unsavedChangesWarning: false })

const secureStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ConvexAuthProvider client={convex} storage={Platform.OS === 'web' ? undefined : secureStorage}>
        <AuthGate>
          <Stack
            screenOptions={{
              headerTitle: '', headerShadowVisible: false, headerTintColor: theme.color.accent,
              headerStyle: { backgroundColor: theme.color.bg }, animation: 'slide_from_right',
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="session/coach" options={{ headerShown: false, gestureEnabled: false }} />
          </Stack>
        </AuthGate>
      </ConvexAuthProvider>
    </GestureHandlerRootView>
  )
}
