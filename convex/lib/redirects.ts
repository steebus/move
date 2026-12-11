/** Where sign-in may send the browser back to: the site itself (same origin) or the Android app's scheme. */
export function allowedRedirect(redirectTo: string, site: string): string {
  if (redirectTo.startsWith('move://')) return redirectTo
  if (!site) throw new Error('SITE_URL is not set')
  const base = new URL(site)
  const target = new URL(redirectTo, base)
  if (target.origin !== base.origin) throw new Error(`redirect not allowed: ${redirectTo}`)
  return redirectTo.startsWith('/') ? target.toString() : redirectTo
}
