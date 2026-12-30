import { useQuery } from 'convex/react'
import { useState } from 'react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Doc } from '../../../convex/_generated/dataModel'
import { cardStyle } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { guessFrom } from '@/lib/alike'
import { type NextWeight, nextWeight } from '@/lib/rules'
import { SIX_REPS } from '@/lib/rules.constants'
import { enter } from '@/motion'
import { numeral, theme } from '@/theme'

const kg = (n: number) => `${Math.round(n * 100) / 100} kg`
const why = (n: NextWeight) => {
  if (n.reps === undefined) return `Same as last time: ${kg(n.from)}`
  const did = `your lowest set was ${n.reps} ${n.reps === 1 ? 'rep' : 'reps'} at ${kg(n.from)}`
  if (n.change === 'same') return `Same weight: ${did}`
  return `${n.change === 'up' ? 'Up' : 'Down'} ${kg(Math.abs(n.weight - n.from))}: ${did}`
}

/**
 * The weight to use next for sets of 6: the coach's rule, on the last session the coach would go by. With no weight
 * ever logged (`fresh`), a guess from lifts like it.
 */
export function NextWeightCard({ exercise, lastSetAt, fresh }: { exercise: Doc<'exercises'>; lastSetAt?: number; fresh: boolean }) {
  const last = useQuery(api.sessions.lastFor, lastSetAt === undefined ? 'skip' : { exerciseId: exercise._id, before: lastSetAt + 1 })
  const library = useQuery(api.exercises.list, fresh ? {} : 'skip')
  const records = useQuery(api.exercises.lastRecords, fresh ? {} : 'skip')
  const [now] = useState(() => Date.now())
  if ((lastSetAt !== undefined && !last) || (fresh && (!library || !records))) return null
  const next = nextWeight(last ?? [], SIX_REPS, exercise.pattern)
  const guess = fresh && !next ? guessFrom(exercise, library!, records!, now) : undefined
  return (
    <Animated.View entering={enter.fade} style={[cardStyle, { gap: 2 }]}>
      <Text style={{ fontSize: 15, fontWeight: '600' }}>Next weight for 6 reps</Text>
      {next ? (
        <View>
          <Text style={[numeral(36), { color: theme.color.accent }]}>{kg(next.weight)}</Text>
          <Text style={{ fontSize: 15, color: theme.color.muted }}>{why(next)}</Text>
        </View>
      ) : guess ? (
        <View style={{ gap: 2 }}>
          <Text style={[numeral(36), { color: theme.color.accent }]}>~{kg(guess.weight)}</Text>
          <Text style={{ fontSize: 15 }}>Estimated 1RM ~{Math.round(guess.e1rm)} kg</Text>
          <Text style={{ fontSize: 15, fontWeight: '700' }}>{guess.label} confidence ({Math.round(guess.trust * 100)}/100)</Text>
          <Text style={{ fontSize: 15, color: theme.color.muted }}>A guess from {guess.from.join(', ')}. Your own sets replace it once you log this.</Text>
        </View>
      ) : (
        <Text style={{ fontSize: 15, color: theme.color.muted }}>Finish a workout with this exercise, with a weight, to get one.</Text>
      )}
    </Animated.View>
  )
}
