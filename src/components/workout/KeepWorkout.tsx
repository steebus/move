import { useMutation, useQuery } from 'convex/react'
import { useState } from 'react'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/Button'
import { Text } from '@/components/ui/Text'
import { theme } from '@/theme'

/** After doing a one-off: the offer to save it with your activities. Shows nothing for a workout already saved. */
export function KeepWorkout({ id }: { id?: Id<'workouts'> }) {
  const workout = useQuery(api.workouts.get, id ? { id } : 'skip')
  const keep = useMutation(api.workouts.keep)
  const [kept, setKept] = useState(false)
  if (kept) return <Text style={{ fontSize: 16, fontWeight: '600', color: theme.color.muted }}>Saved to your activities.</Text>
  if (!workout?.oneOff) return null
  return <Button kind="secondary" label="Save to my activities" onPress={() => {
    setKept(true)
    keep({ id: workout._id }).catch(() => setKept(false))
  }} />
}
