import { useQuery } from 'convex/react'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'

const STALE_MS = 10 * 60_000

/**
 * A program as it stands (the active one without an id). undefined = loading, null = none. The time it's judged at
 * moves on when you come back to the screen, and the last answer stays up meanwhile.
 */
export function useProgram(id?: string) {
  const [now, setNow] = useState(() => Date.now())
  useFocusEffect(useCallback(() => setNow(n => (Date.now() - n > STALE_MS ? Date.now() : n)), []))
  const fresh = useQuery(api.programs.view, { id: id as Id<'programs'> | undefined, now })
  const [kept, setKept] = useState(fresh)
  useEffect(() => { if (fresh !== undefined) setKept(fresh) }, [fresh])
  return fresh === undefined ? kept : fresh
}
