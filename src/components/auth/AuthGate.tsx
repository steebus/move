import { useAuthActions, useConvexAuth } from '@convex-dev/auth/react'
import { useConvex } from 'convex/react'
import { ConvexError } from 'convex/values'
import { type ReactNode, useEffect, useState } from 'react'
import { api } from '../../../convex/_generated/api'
import { Paper } from '@/components/ui/Paper'
import { SignIn } from './SignIn'

// Signed out → sign-in screen. Signed in as anyone but the owner → signed back out with a message.
export function AuthGate({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth()
  const { signOut } = useAuthActions()
  const convex = useConvex()
  const [allowed, setAllowed] = useState<boolean | null>(null)
  const [message, setMessage] = useState<string>()

  useEffect(() => {
    if (!isAuthenticated) { setAllowed(null); return }
    convex.query(api.ping.ping, {}).then(
      () => setAllowed(true),
      e => {
        if (e instanceof ConvexError) { setMessage('This app is private.'); setAllowed(false); void signOut() }
        // A network or server hiccup isn't a verdict: keep going. ponytail: the server still gates every query.
        else setAllowed(prev => prev ?? true)
      },
    )
  }, [isAuthenticated, convex, signOut])

  // Don't wait on the owner check to draw the app: every query is owner-gated on the server anyway, and a
  // stranger is signed out the moment the check answers. Only the auth handshake itself shows a blank page.
  if (isLoading) return <Paper />
  if (!isAuthenticated || allowed === false) return <SignIn message={message} />
  return children
}
