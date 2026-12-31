import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { ConvexReactClient } from 'convex/react'
import {
  AtkinsonHyperlegibleNext_400Regular, AtkinsonHyperlegibleNext_500Medium, AtkinsonHyperlegibleNext_600SemiBold,
  AtkinsonHyperlegibleNext_700Bold, AtkinsonHyperlegibleNext_800ExtraBold, useFonts,
} from '@expo-google-fonts/atkinson-hyperlegible-next'
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import * as SecureStore from 'expo-secure-store'
import { useEffect } from 'react'
import { Platform } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AuthGate } from '@/components/auth/AuthGate'
import { scheme, theme } from '@/theme'
import { WipeLayer } from '@/components/ui/Wipe'
import { UploadEquipment } from '@/components/workout/TrainWith'

void SplashScreen.preventAutoHideAsync()

// Web: keyboard focus rings in the palette instead of the browser's default, and the page's light or dark scrollbars.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const css = document.createElement('style')
  css.textContent = `button:focus-visible,a:focus-visible,[role="button"]:focus-visible,[role="tab"]:focus-visible,[role="radio"]:focus-visible{outline:2px solid ${theme.color.accent}!important;outline-offset:2px}html{color-scheme:${scheme};background:${theme.color.bg}}`
  document.head.appendChild(css)
}

const convex = new ConvexReactClient(process.env.EXPO_PUBLIC_CONVEX_URL!, { unsavedChangesWarning: false })

const secureStorage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    AtkinsonHyperlegibleNext_400Regular, AtkinsonHyperlegibleNext_500Medium, AtkinsonHyperlegibleNext_600SemiBold,
    AtkinsonHyperlegibleNext_700Bold, AtkinsonHyperlegibleNext_800ExtraBold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold,
  })
  // A font that fails falls back to the system face. On the web the page draws at once and the face swaps in.
  const ready = fontsLoaded || !!fontError || Platform.OS === 'web'
  useEffect(() => { if (ready) void SplashScreen.hideAsync() }, [ready])
  if (!ready) return null
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.color.bg }}>
      <StatusBar style="auto" />
      <ConvexAuthProvider client={convex} storage={Platform.OS === 'web' ? undefined : secureStorage}>
        <AuthGate>
          <Stack
            screenOptions={{
              headerTitle: '', headerShadowVisible: false, headerTintColor: theme.color.text, headerTitleStyle: { fontFamily: theme.family.bold },
              headerStyle: { backgroundColor: theme.color.bg }, animation: 'fade', contentStyle: { backgroundColor: theme.color.bg },
            }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="session/coach" options={{ headerShown: false, gestureEnabled: false }} />
          </Stack>
          <UploadEquipment />
          <WipeLayer />
        </AuthGate>
      </ConvexAuthProvider>
    </GestureHandlerRootView>
  )
}
