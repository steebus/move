import { useAuthActions } from '@convex-dev/auth/react'
import { makeRedirectUri } from 'expo-auth-session'
import { openAuthSessionAsync } from 'expo-web-browser'
import { useState } from 'react'
import { Platform, Pressable, Text, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { theme } from '@/theme'

export function SignIn({ message }: { message?: string }) {
  const { signIn } = useAuthActions()
  const [busy, setBusy] = useState(false)

  async function go() {
    setBusy(true)
    try {
      const redirectTo = makeRedirectUri()
      const { redirect } = await signIn('google', { redirectTo })
      if (Platform.OS === 'web' || !redirect) return // web navigates away by itself
      const result = await openAuthSessionAsync(redirect.toString(), redirectTo)
      if (result.type === 'success') {
        const code = new URL(result.url).searchParams.get('code')
        if (code) await signIn('google', { code })
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: theme.space.lg, backgroundColor: theme.color.bg }}>
      <Animated.Text entering={FadeInDown.springify()} style={{ fontSize: theme.font.huge, fontWeight: '800', color: theme.color.text }}>
        Move
      </Animated.Text>
      {message ? <Text style={{ color: theme.color.danger }}>{message}</Text> : null}
      <Pressable
        onPress={go}
        disabled={busy}
        style={({ pressed }) => ({
          backgroundColor: theme.color.accent, paddingHorizontal: theme.space.xl, paddingVertical: theme.space.lg,
          borderRadius: theme.radius.pill, opacity: busy ? 0.6 : 1, transform: [{ scale: pressed ? 0.96 : 1 }],
        })}>
        <Text style={{ color: theme.color.accentText, fontSize: theme.font.body, fontWeight: '700' }}>Sign in with Google</Text>
      </Pressable>
    </View>
  )
}
