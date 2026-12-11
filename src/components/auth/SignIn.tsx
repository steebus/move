import { useAuthActions } from '@convex-dev/auth/react'
import { makeRedirectUri } from 'expo-auth-session'
import { openAuthSessionAsync } from 'expo-web-browser'
import { useState } from 'react'
import { Platform, View } from 'react-native'
import { Text, AnimatedText } from '@/components/ui/Text'
import { FadeInDown } from 'react-native-reanimated'
import { Button } from '@/components/ui/Button'
import { Paper } from '@/components/ui/Paper'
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
      <Paper />
      <AnimatedText entering={FadeInDown.springify()} style={{ fontSize: 72, fontWeight: '700' }}>
        Move
      </AnimatedText>
      {message ? <Text style={{ color: theme.color.red, fontSize: 17, textAlign: 'center', paddingHorizontal: theme.space.lg }}>{message}</Text> : null}
      <Button size="lg" label="Sign in with Google" onPress={go} disabled={busy} />
    </View>
  )
}
