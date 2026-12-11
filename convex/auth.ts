import Google from '@auth/core/providers/google'
import { convexAuth } from '@convex-dev/auth/server'

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Google],
  callbacks: {
    async redirect({ redirectTo }) {
      // Web lands back on SITE_URL; the Android app comes back through its own scheme.
      const site = process.env.SITE_URL ?? ''
      if (redirectTo.startsWith('move://') || (site && redirectTo.startsWith(site))) return redirectTo
      if (redirectTo.startsWith('/')) return site + redirectTo
      throw new Error(`redirect not allowed: ${redirectTo}`)
    },
  },
})
