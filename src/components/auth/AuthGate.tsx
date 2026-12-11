import { useAuthActions, useConvexAuth } from '@convex-dev/auth/react'
import { useConvex } from 'convex/react'
import { ConvexError } from 'convex/values'
import { type ReactNode, useEffect, useState } from 'react'
import { api } from '../../../convex/_generated/api'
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

  if (isLoading || (isAuthenticated && allowed === null)) return null
  if (!isAuthenticated || !allowed) return <SignIn message={message} />
  return children
}
