// The parts of signing an agent in that need no database. Shared by the server (convex/oauth.ts) and the /connect page.
export type Client = { name: string; redirects: string[] }

const toUrlSafe = (b64: string) => b64.replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
export const base64url = (bytes: Uint8Array) => toUrlSafe(btoa(String.fromCharCode(...bytes)))

const isLoopback = (u: URL) => u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
const parse = (s: string) => { try { return new URL(s) } catch { return undefined } }

/** Where an agent may be sent back to: an https site, or a program on your own computer. */
export function okRedirect(uri: string): boolean {
  const u = parse(uri)
  return !!u && (u.protocol === 'https:' || isLoopback(u)) && !u.hash && !u.username && !u.password
}

/**
 * Anyone may register a client, so registering proves nothing and there's nothing worth storing: the id *is* the
 * registration. What protects you is approving it on /connect, which shows where the access goes.
 */
export const clientId = (c: Client) => toUrlSafe(btoa(encodeURIComponent(JSON.stringify([c.name, ...c.redirects]))))

export function readClient(id: string): Client | null {
  try {
    const [name, ...redirects] = JSON.parse(decodeURIComponent(atob(id.replaceAll('-', '+').replaceAll('_', '/')))) as unknown[]
    if (typeof name !== 'string' || !redirects.length || !redirects.every(r => typeof r === 'string' && okRedirect(r))) return null
    return { name, redirects: redirects as string[] }
  } catch { return null }
}

/** The redirect must be one it registered, to the letter; a program on your computer may pick a new port each time. */
export function ownsRedirect(c: Client, uri: string): boolean {
  if (!okRedirect(uri)) return false
  const portless = (s: string) => { const u = new URL(s); if (isLoopback(u)) u.port = ''; return u.toString() }
  return c.redirects.some(r => r === uri || portless(r) === portless(uri))
}

/** Who gets the access, in words: the site, or this computer. */
export const goesTo = (uri: string) => { const u = new URL(uri); return isLoopback(u) ? 'an app on this computer' : u.host }

export function withParams(uri: string, params: Record<string, string | undefined>): string {
  const u = new URL(uri)
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v)
  return u.toString()
}
