import { useQuery } from 'convex/react'
import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { enter } from '@/motion'
import { theme } from '@/theme'

/** The activity's highlights as stickers: "Longest workout this month", "First Red top in 3 weeks"… */
export function Highlights({ sessionId, from = 0 }: { sessionId: Id<'sessions'>; from?: number }) {
  const list = useQuery(api.sessions.highlights, { id: sessionId })
  if (!list?.length) return null
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }} accessibilityLabel={`Highlights: ${list.join('; ')}`}>
      {list.map((h, i) => (
        <Animated.View key={h} entering={enter.item(from + i)} style={{ backgroundColor: theme.color.highlight, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: theme.color.ink }}>★ {h}</Text>
        </Animated.View>
      ))}
    </View>
  )
}
