// Which activity a navigation target belongs to, so the page wipe can take its colour.
import { ACTIVITY_KINDS, type ActivityKind } from './activity'

export type Href = string | { pathname: string; params?: Record<string, unknown> }

export function kindOfHref(href: Href): ActivityKind | null {
  const path = typeof href === 'string' ? href : href.pathname
  const param = typeof href === 'string' ? undefined : href.params?.kind
  if (ACTIVITY_KINDS.includes(param as ActivityKind)) return param as ActivityKind
  if (/^\/runs?(\/|$)/.test(path)) return 'run'
  if (/^\/climbs?(\/|$)/.test(path)) return 'climb'
  return null
}
