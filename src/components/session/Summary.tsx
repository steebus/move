import { useQuery } from 'convex/react'
import { useEffect } from 'react'
import { Text, View } from 'react-native'
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/Button'
import { springs, useMotion } from '@/motion'
import { haptic } from '@/platform'
import { theme } from '@/theme'

const LABEL = { weight: 'heaviest weight', reps: 'most reps', seconds: 'longest time', distance: 'longest distance', e1rm: 'best estimated 1RM' } as const

function Burst({ i }: { i: number }) {
  const v = useSharedValue(0)
  useEffect(() => { v.value = withDelay(i * 60, withRepeat(withSequence(withTiming(1, { duration: 900 }), withTiming(0, { duration: 0 })), 2)) }, [i, v])
  const angle = (i / 10) * Math.PI * 2
  const style = useAnimatedStyle(() => ({
    position: 'absolute', opacity: 1 - v.value,
    transform: [{ translateX: Math.cos(angle) * 110 * v.value }, { translateY: Math.sin(angle) * 110 * v.value }, { scale: 0.6 + v.value }],
  }))
  return <Animated.Text style={[{ fontSize: 22 }, style]}>{i % 2 ? '⭐' : '✨'}</Animated.Text>
}

/** End-of-workout summary, with a celebration for personal bests. */
export function Summary({ sessionId, onDone }: { sessionId: Id<'sessions'>; onDone: () => void }) {
  const summary = useQuery(api.sessions.summary, { id: sessionId })
  const { reduce } = useMotion()
  const pop = useSharedValue(0.6)
  useEffect(() => {
    if (!summary) return
    haptic(summary.bests.length ? 'heavy' : 'success')
    pop.value = withSpring(1, springs.bouncy)
  }, [summary, pop])
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }))
  if (!summary) return null
  const mins = Math.round(summary.durationMs / 60000)
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: theme.space.xl, gap: theme.space.lg, backgroundColor: theme.color.bg }}>
      <View style={{ alignItems: 'center', justifyContent: 'center' }}>
        {summary.bests.length > 0 && !reduce && Array.from({ length: 10 }, (_, i) => <Burst key={i} i={i} />)}
        <Animated.Text style={[{ fontSize: 64 }, popStyle]}>{summary.bests.length ? '🏆' : '💪'}</Animated.Text>
      </View>
      <Animated.Text entering={FadeInUp.delay(100).springify()} style={{ fontSize: 32, fontWeight: '800', color: theme.color.text }}>
        Workout done
      </Animated.Text>
      <Animated.View entering={FadeInUp.delay(200).springify()} style={{ flexDirection: 'row', gap: theme.space.xl }}>
        {[[summary.setCount, 'sets'], [mins, 'minutes'], [Math.round(summary.volume), 'kg moved']].map(([v, l]) => (
          <View key={l} style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: 28, fontWeight: '800', color: theme.color.text }}>{v}</Text>
            <Text style={{ color: theme.color.muted }}>{l}</Text>
          </View>
        ))}
      </Animated.View>
      {summary.bests.map((b, i) => (
        <Animated.View key={b.name} entering={ZoomIn.delay(350 + i * 120).springify()} style={{ backgroundColor: theme.color.surface, borderRadius: theme.radius.md, padding: theme.space.md, width: '100%' }}>
          <Text style={{ fontWeight: '800', color: theme.color.accent }}>New best · {b.name}</Text>
          <Text style={{ color: theme.color.muted }}>{b.keys.map(k => LABEL[k]).join(', ')}</Text>
        </Animated.View>
      ))}
      <Button size="lg" label="Done" onPress={onDone} />
    </View>
  )
}
