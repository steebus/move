import { useQuery } from 'convex/react'
import { useEffect } from 'react'
import { View } from 'react-native'
import Animated, { FadeInUp, useAnimatedStyle, useSharedValue, withDelay, withSpring, ZoomIn } from 'react-native-reanimated'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Button } from '@/components/ui/Button'
import { Paper } from '@/components/ui/Paper'
import { AnimatedText, Text } from '@/components/ui/Text'
import { springs } from '@/motion'
import { haptic } from '@/platform'
import { theme } from '@/theme'

const LABEL = { weight: 'heaviest weight', reps: 'most reps', seconds: 'longest time', distance: 'longest distance', e1rm: 'best estimated 1RM' } as const

/** A personal best, written in red ballpoint and underlined as the line draws in. */
function Best({ name, keys, i }: { name: string; keys: (keyof typeof LABEL)[]; i: number }) {
  const line = useSharedValue(0)
  useEffect(() => { line.value = withDelay(450 + i * 140, withSpring(1, springs.bouncy)) }, [i, line])
  const lineStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: line.value }], transformOrigin: 'left' }))
  return (
    <Animated.View entering={FadeInUp.delay(350 + i * 140).springify()} style={{ alignSelf: 'stretch' }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: theme.color.red }}>New best: {name}</Text>
      <Animated.View style={[{ height: 2.5, backgroundColor: theme.color.red, marginVertical: 2 }, lineStyle]} />
      <Text style={{ fontSize: 17 }}>{keys.map(k => LABEL[k]).join(', ')}</Text>
    </Animated.View>
  )
}

/** End-of-workout page: the day's tally ruled in boxes, bests in red, and a stamp when there's a best. */
export function Summary({ sessionId, onDone }: { sessionId: Id<'sessions'>; onDone: () => void }) {
  const summary = useQuery(api.sessions.summary, { id: sessionId })
  useEffect(() => {
    if (summary) haptic(summary.bests.length ? 'heavy' : 'success')
  }, [summary])
  if (!summary) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Paper />
        <Text style={{ fontSize: 18, color: theme.color.muted }}>Adding it up…</Text>
      </View>
    )
  }
  const mins = Math.round(summary.durationMs / 60000)
  const tally: [number, string][] = [[summary.setCount, summary.setCount === 1 ? 'set' : 'sets'], [mins, 'minutes']]
  if (summary.volume > 0) tally.push([Math.round(summary.volume), 'kg moved'])
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: theme.space.xl, gap: theme.space.xl }}>
      <Paper />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <AnimatedText accessibilityRole="header" entering={FadeInUp.springify()} style={{ fontSize: 44, fontWeight: '700' }}>
          Workout done
        </AnimatedText>
        {summary.bests.length > 0 && (
          <Animated.View
            entering={ZoomIn.delay(250).springify().damping(9)}
            style={{ borderWidth: 3, borderColor: theme.color.red, paddingHorizontal: 10, paddingVertical: 2, transform: [{ rotate: '-8deg' }] }}>
            <Text style={{ fontSize: 22, fontWeight: '700', color: theme.color.red, letterSpacing: 2 }}>BEST</Text>
          </Animated.View>
        )}
      </View>
      <Animated.View entering={FadeInUp.delay(150).springify()} style={{ flexDirection: 'row', borderWidth: theme.rule, borderColor: theme.color.line }}>
        {tally.map(([v, l], i) => (
          <View key={l} style={{ flex: 1, alignItems: 'center', paddingVertical: theme.space.md, borderLeftWidth: i ? theme.rule : 0, borderColor: theme.color.line }}>
            <Text style={{ fontSize: 40, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{v}</Text>
            <Text style={{ fontSize: 16 }}>{l}</Text>
          </View>
        ))}
      </Animated.View>
      {summary.bests.map((b, i) => <Best key={b.name} name={b.name} keys={b.keys} i={i} />)}
      <Button size="xl" label="Done" onPress={onDone} />
    </View>
  )
}
