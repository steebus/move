import { View } from 'react-native'
import Animated from 'react-native-reanimated'
import { Text } from '@/components/ui/Text'
import type { Doc } from '../../../convex/_generated/dataModel'
import type { Block, Track } from '../../../convex/schema'
import { blockSummary, kindName, targetSummary } from '@/components/workout/BlockCard'
import { type Step, upNextAt } from '@/lib/coach'
import { layout } from '@/motion'
import { theme } from '@/theme'

const letterOf = (i: number) => String.fromCharCode(65 + i)

/**
 * The whole workout in order: each block a ruled group with its exercises nested inside, a clear break between
 * blocks, what's done faded, the exercise you're on in volt and the one coming up tagged.
 */
export function Sequence({ blocks, step, names, restBetween }: {
  blocks: Block[]; step: Step; names: Map<string, Doc<'exercises'>>; restBetween?: (blockIndex: number) => number
}) {
  const on = step.kind === 'set' || step.kind === 'work' || step.kind === 'roundEnd' ? step.at : null
  const next = upNextAt(blocks, step)
  const here = on?.blockIndex ?? next?.blockIndex ?? (step.kind === 'done' ? blocks.length : 0)
  const used = blocks.map((b, i) => [b, i] as const).filter(([b]) => b.exercises.length)
  return (
    <View style={{ gap: 0 }} accessibilityLabel="Workout order">
      <Text style={{ fontSize: 15, fontWeight: '700', color: theme.color.muted, marginBottom: theme.space.sm }}>WORKOUT</Text>
      {used.map(([b, i], k) => {
        const done = i < here
        const current = i === here
        const rest = restBetween?.(i) ?? 0
        return (
          <View key={i}>
            <Animated.View layout={layout} style={{
              borderWidth: current ? 2 : theme.rule, borderColor: current ? theme.color.accent : theme.color.line, borderRadius: theme.radius.sm,
              backgroundColor: theme.color.surface, opacity: done ? 0.5 : 1, overflow: 'hidden',
            }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: theme.space.sm, paddingHorizontal: theme.space.md, paddingVertical: theme.space.sm, backgroundColor: current ? theme.color.soft : theme.color.shade }}>
                <Text style={{ fontSize: 18, fontWeight: '800' }}>{done ? '✓ ' : ''}{letterOf(k)} · {kindName(b)}</Text>
                <Text style={{ fontSize: 14, color: theme.color.muted, flexShrink: 1 }} numberOfLines={1}>
                  {current && on ? `round ${on.round}${b.rounds ? ` of ${b.rounds}` : ''} · ` : ''}{blockSummary(b)}
                </Text>
              </View>
              {b.exercises.map((e, j) => {
                const ex = names.get(e.exerciseId)
                const isOn = !!on && on.blockIndex === i && on.exerciseIndex === j
                const isNext = !!next && next.blockIndex === i && next.exerciseIndex === j && !isOn
                return (
                  <View key={j} style={{
                    flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 44, paddingHorizontal: theme.space.md,
                    borderLeftWidth: 5, borderLeftColor: isOn ? theme.color.highlight : 'transparent',
                    backgroundColor: isOn ? theme.color.highlight : 'transparent',
                  }}>
                    <Text style={{ fontSize: 14, fontWeight: '800', width: 28, color: isOn ? theme.color.ink : theme.color.muted }}>{letterOf(k)}{j + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 17, fontWeight: isOn ? '800' : '600', color: isOn ? theme.color.ink : theme.color.text }}>{ex?.name ?? '…'}</Text>
                      {b.kind === 'standard' && ex && <Text style={{ fontSize: 13, color: isOn ? theme.color.ink : theme.color.muted }}>{targetSummary(e.targets, ex.tracks as Track[])}</Text>}
                    </View>
                    {isNext && <Text style={{ fontSize: 12, fontWeight: '800', color: theme.color.accent, letterSpacing: 1 }}>NEXT</Text>}
                  </View>
                )
              })}
            </Animated.View>
            {k < used.length - 1 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.sm }}>
                <View style={{ flex: 1, height: 2, backgroundColor: theme.color.line }} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: theme.color.muted }}>{rest ? `rest ${rest >= 60 && rest % 60 === 0 ? `${rest / 60} min` : `${rest} s`}` : 'then'}</Text>
                <View style={{ flex: 1, height: 2, backgroundColor: theme.color.line }} />
              </View>
            )}
          </View>
        )
      })}
    </View>
  )
}
