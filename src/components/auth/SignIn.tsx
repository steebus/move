import { useAuthActions } from '@convex-dev/auth/react'
import { makeRedirectUri } from 'expo-auth-session'
import { openAuthSessionAsync } from 'expo-web-browser'
import { useState } from 'react'
import { Platform, View } from 'react-native'
import { Text, AnimatedText } from '@/components/ui/Text'
import { Button } from '@/components/ui/Button'
import { enter } from '@/motion'
import { display, theme } from '@/theme'

export function SignIn({ message }: { message?: string }) {
  const { signIn } = useAuthActions()
  const [busy, setBusy] = useState(false)

  async function go() {
    setBusy(true)
    try {
      // An agent's sign-in request lives in the address, so come back to it.
      const redirectTo = Platform.OS === 'web' && window.location.pathname === '/connect' ? window.location.href : makeRedirectUri()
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
    <View style={{ flex: 1, justifyContent: 'center', padding: theme.space.xxl, gap: theme.space.xl, backgroundColor: theme.color.accent }}>
      <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center', gap: theme.space.lg }}>
        <AnimatedText entering={enter.item()} accessibilityRole="header" style={[display(132), { color: theme.color.accentText, letterSpacing: 2 }]}>
          Move
        </AnimatedText>
        <Text style={{ color: theme.color.accentText, opacity: 0.85, fontSize: 19, maxWidth: 360 }}>Your lifts, circuits, runs and climbs, in one log.</Text>
        {message ? <Text style={{ color: theme.color.highlight, fontSize: 17, fontWeight: '700' }}>{message}</Text> : null}
        <Button kind="next" size="lg" label={busy ? 'Signing in…' : 'Sign in with Google'} onPress={go} disabled={busy} style={{ alignSelf: 'flex-start', marginTop: theme.space.md }} />
      </View>
    </View>
  )
}
