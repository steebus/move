import { View } from 'react-native'
import { Text, TextInput } from '@/components/ui/Text'
import Animated, { FadeInDown, FadeOutUp, LinearTransition } from 'react-native-reanimated'
import type { Doc } from '../../../convex/_generated/dataModel'
import type { Block, Targets, Track } from '../../../convex/schema'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { cardStyle } from '@/components/ui/Screen'
import { theme } from '@/theme'
import { TargetEditor } from './TargetEditor'

const TRACK_LABEL: Record<Track, string> = { reps: 'Reps', weight: 'Weight (kg)', time: 'Time (s)', distance: 'Distance (m)' }

function NumberBox({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: theme.color.muted, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label} keyboardType="number-pad" value={String(value)}
        onChangeText={t => onChange(Number(t) || 0)}
        style={{ borderWidth: 1, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: 8, width: 72, fontSize: 16, textAlign: 'center', color: theme.color.text }}
      />
    </View>
  )
}

const move = <T,>(list: T[], i: number, d: number) => {
  const j = i + d
  if (j < 0 || j >= list.length) return list
  const next = [...list]
  ;[next[i], next[j]] = [next[j], next[i]]
  return next
}

export function BlockCard({ index, block, total, exercises, onChange, onMove, onRemove, onAddExercise }: {
  index: number; block: Block; total: number; exercises: Map<string, Doc<'exercises'>>
  onChange: (b: Block) => void; onMove: (d: number) => void; onRemove: () => void; onAddExercise: () => void
}) {
  const setKind = (kind: Block['kind']) => {
    if (kind === block.kind) return
    onChange(kind === 'timed'
      ? { kind: 'timed', exercises: block.exercises, rounds: 8, workSec: 20, restSec: 10 }
      : { kind: 'standard', exercises: block.exercises, rounds: 3, restBetweenSec: 30, restAfterRoundSec: 90 })
  }
  const setTarget = (ei: number, track: Track, t: Targets[Track]) =>
    onChange({ ...block, exercises: block.exercises.map((e, i) => (i === ei ? { ...e, targets: { ...e.targets, [track]: t } } : e)) })

  return (
    <Animated.View layout={LinearTransition.springify().damping(16)} entering={FadeInDown.springify()} exiting={FadeOutUp} style={[cardStyle, { gap: theme.space.md }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 18, fontWeight: '700', color: theme.color.text }}>Block {index + 1}</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          <Button kind="ghost" label="↑" accessibilityLabel="Move block up" disabled={index === 0} onPress={() => onMove(-1)} />
          <Button kind="ghost" label="↓" accessibilityLabel="Move block down" disabled={index === total - 1} onPress={() => onMove(1)} />
          <Button kind="ghost" label="✕" accessibilityLabel="Remove block" onPress={onRemove} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
        <Chip label="Sets / circuit" selected={block.kind === 'standard'} onPress={() => setKind('standard')} />
        <Chip label="Timed (Tabata)" selected={block.kind === 'timed'} onPress={() => setKind('timed')} />
      </View>
      {block.kind === 'standard' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md, alignItems: 'flex-end' }}>
          <View style={{ gap: 4 }}>
            <Text style={{ color: theme.color.muted, fontSize: 13, fontWeight: '600' }}>Rounds</Text>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <Chip label="Open" selected={block.rounds === null} onPress={() => onChange({ ...block, rounds: block.rounds === null ? 3 : null })} />
              {block.rounds !== null && (
                <TextInput accessibilityLabel="Rounds" keyboardType="number-pad" value={String(block.rounds)} onChangeText={t => onChange({ ...block, rounds: Math.max(1, Number(t) || 1) })}
                  style={{ borderWidth: 1, borderColor: theme.color.line, borderRadius: theme.radius.sm, padding: 8, width: 56, fontSize: 16, textAlign: 'center' }} />
              )}
            </View>
          </View>
          <NumberBox label="Rest between (s)" value={block.restBetweenSec} onChange={restBetweenSec => onChange({ ...block, restBetweenSec })} />
          <NumberBox label="Rest after round (s)" value={block.restAfterRoundSec} onChange={restAfterRoundSec => onChange({ ...block, restAfterRoundSec })} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.md }}>
          <NumberBox label="Intervals" value={block.rounds} onChange={rounds => onChange({ ...block, rounds: Math.max(1, rounds) })} />
          <NumberBox label="Work (s)" value={block.workSec} onChange={workSec => onChange({ ...block, workSec })} />
          <NumberBox label="Rest (s)" value={block.restSec} onChange={restSec => onChange({ ...block, restSec })} />
        </View>
      )}
      {block.exercises.map((be, ei) => {
        const ex = exercises.get(be.exerciseId)
        return (
          <Animated.View key={`${be.exerciseId}-${ei}`} layout={LinearTransition.springify()} entering={FadeInDown.springify()} exiting={FadeOutUp}
            style={{ borderTopWidth: 1, borderColor: theme.color.line, paddingTop: theme.space.md, gap: theme.space.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 16, fontWeight: '700', color: theme.color.text, flexShrink: 1 }}>
                {block.kind === 'standard' && block.exercises.length > 1 ? `${String.fromCharCode(65 + index)}${ei + 1}  ` : ''}{ex?.name ?? '…'}
              </Text>
              <View style={{ flexDirection: 'row', gap: 2 }}>
                <Button kind="ghost" label="↑" accessibilityLabel="Move exercise up" disabled={ei === 0} onPress={() => onChange({ ...block, exercises: move(block.exercises, ei, -1) })} />
                <Button kind="ghost" label="↓" accessibilityLabel="Move exercise down" disabled={ei === block.exercises.length - 1} onPress={() => onChange({ ...block, exercises: move(block.exercises, ei, 1) })} />
                <Button kind="ghost" label="✕" accessibilityLabel="Remove exercise" onPress={() => onChange({ ...block, exercises: block.exercises.filter((_, i) => i !== ei) })} />
              </View>
            </View>
            {block.kind === 'standard' && ex?.tracks.map(t => (
              <TargetEditor key={t} label={TRACK_LABEL[t]} target={be.targets[t]} allowFailure={t === 'reps' || t === 'time'} onChange={v => setTarget(ei, t, v)} />
            ))}
          </Animated.View>
        )
      })}
      <Button kind="secondary" label="+ Add exercise" onPress={onAddExercise} />
    </Animated.View>
  )
}

export { move }
