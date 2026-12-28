import { useQuery } from 'convex/react'
import { useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Doc } from '../../../convex/_generated/dataModel'
import { Chip } from '@/components/ui/Chip'
import { Row } from '@/components/ui/Row'
import { Sheet } from '@/components/ui/Sheet'
import { Text } from '@/components/ui/Text'
import { type ActivityKind, offers } from '@/lib/activity'
import { soreFrom } from '@/lib/injuries'
import { MUSCLE_LABELS, type Muscle } from '@/lib/muscles'
import { alternatives } from '@/lib/swap'
import { theme } from '@/theme'
import { useTrainWith } from './TrainWith'

const labels = (ms: string[]) => ms.map(m => MUSCLE_LABELS[m as Muscle] ?? m).join(', ')

/** Stand-ins for an exercise that work the same main muscles, closest first; ones that load an injury go last. */
export function SwapSheet({ exercise, inWorkout, kind, onPick, onClose }: {
  exercise: Doc<'exercises'> | undefined; inWorkout: string[]; kind: ActivityKind; onPick: (to: Doc<'exercises'>) => void; onClose: () => void
}) {
  const library = useQuery(api.exercises.list, exercise ? {} : 'skip')
  const injuries = useQuery(api.injuries.list, exercise ? {} : 'skip')
  const { where, usable } = useTrainWith()
  const [everything, setEverything] = useState(false)
  const all = exercise && library && injuries
    ? alternatives(exercise, library.filter(e => offers(kind, e) && !inWorkout.includes(e._id))).map(e => ({ e, sore: soreFrom(e, injuries) }))
    : undefined
  const fits = all?.filter(x => everything || where === 'gym' || usable(x.e))
  const shown = fits && [...fits.filter(x => !x.sore.length), ...fits.filter(x => x.sore.length)]
  return (
    <Sheet popup open={!!exercise} onClose={onClose} title={exercise ? `Swap ${exercise.name}` : ''}>
      {exercise && <Text style={{ color: theme.color.muted }}>Also works your {labels(exercise.primaryMuscles).toLowerCase()}, closest first.</Text>}
      {where !== 'gym' && (
        <View style={{ flexDirection: 'row', gap: theme.space.sm, marginTop: theme.space.sm }}>
          <Chip label={where === 'mine' ? 'My equipment' : 'Bodyweight'} selected={!everything} onPress={() => setEverything(false)} />
          <Chip label="Any equipment" selected={everything} onPress={() => setEverything(true)} />
        </View>
      )}
      {shown?.length === 0 && (
        <Text style={{ marginTop: theme.space.md }}>{all!.length ? 'Nothing for these muscles with that equipment.' : 'Nothing else in your library works these muscles.'}</Text>
      )}
      {shown?.map(({ e, sore }) => (
        <Row key={e._id} onPress={() => onPick(e)} style={{ paddingVertical: theme.space.sm, paddingHorizontal: theme.space.xs, borderBottomWidth: theme.rule / 2, borderColor: theme.color.line }}>
          <Text style={{ fontSize: 18, fontWeight: '600' }}>{e.favourite ? '★ ' : ''}{e.name}</Text>
          <Text style={{ color: theme.color.muted, fontSize: 15 }}>{labels(e.primaryMuscles)} · {e.equipment}</Text>
          {sore.length > 0 && <Text style={{ fontSize: 14, color: theme.color.red }}>Injured: {sore.join(', ')}</Text>}
        </Row>
      ))}
    </Sheet>
  )
}
