import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Animated from 'react-native-reanimated'
import type { Doc } from '../../../convex/_generated/dataModel'
import type { Block, Targets, Track } from '../../../convex/schema'
import { type Best, effort, plannedSet, tracked } from '@/lib/effort'
import { describeTarget } from '@/components/coach/SetCard'
import { Button } from '@/components/ui/Button'
import { Tick } from '@/components/ui/Hatch'
import { Caption, NumberInput } from '@/components/ui/NumberInput'
import { Segmented } from '@/components/ui/Segmented'
import { Text } from '@/components/ui/Text'
import { move } from '@/lib/blocks'
import { enter, exit, layout } from '@/motion'
import { theme } from '@/theme'
import { AnimationButton } from '@/components/animation/AnimationButton'
import { TargetEditor } from './TargetEditor'

const TRACK: Record<Track, [string, string]> = { reps: ['Reps', 'reps'], weight: ['Weight', 'kg'], time: ['Time', 's'], distance: ['Distance', 'm'] }
const ORDER: Track[] = ['reps', 'weight', 'time', 'distance']

export const kindName = (b: Block) => (b.kind === 'timed' ? 'Tabata' : b.exercises.length > 1 ? 'Superset' : 'Sets')
export const blockSummary = (b: Block) => b.kind === 'timed'
  ? `${b.rounds} × ${b.workSec}s on / ${b.restSec}s off`
  : `${b.rounds === null ? 'Open' : `${b.rounds} rounds`} · ${b.restAfterRoundSec}s rest`
export const targetSummary = (t: Targets, tracks: Track[]) =>
  ORDER.filter(k => tracks.includes(k) && t[k]).map(k => describeTarget(t[k], k === 'reps' ? ' reps' : ` ${TRACK[k][1]}`)).join(' · ') || 'No targets'

function Chevron({ open, color }: { open: boolean; color?: string }) {
  return <Text style={{ color: color ?? theme.color.text, fontSize: 20, width: 24, textAlign: 'center', transform: [{ rotate: open ? '90deg' : '0deg' }] }}>›</Text>
}

/**
 * A block is the heavy unit: a ruled box with a shaded header you can tick (to select), fold, and act on. Its
 * exercises sit inside as lighter rows on an ink rail, folded to one line until tapped.
 */
export function BlockCard({ letter, block, open, selected, first, last, exercises, onChange, onToggleOpen, onToggleSelect, onMove, onDuplicate, onRemove, onAddExercise, onSwap, hardest, bests }: {
  hardest?: boolean; bests?: Record<string, Best>
  letter: string; block: Block; open: boolean; selected: boolean; first: boolean; last: boolean
  exercises: Map<string, Doc<'exercises'>>
  onChange: (b: Block) => void; onToggleOpen: () => void; onToggleSelect: () => void
  onMove: (d: number) => void; onDuplicate: () => void; onRemove: () => void; onAddExercise: () => void; onSwap: (exerciseIndex: number) => void
}) {
  const [openEx, setOpenEx] = useState<Set<number>>(new Set())
  const toggleEx = (i: number) => setOpenEx(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n })
  const setKind = (kind: Block['kind']) => {
    if (kind === block.kind) return
    onChange(kind === 'timed'
      ? { kind: 'timed', exercises: block.exercises, rounds: 8, workSec: 20, restSec: 10 }
      : { kind: 'standard', exercises: block.exercises, rounds: 3, restBetweenSec: 30, restAfterRoundSec: 90 })
  }
  const setTarget = (ei: number, track: Track, t: Targets[Track]) =>
    onChange({ ...block, exercises: block.exercises.map((e, i) => (i === ei ? { ...e, targets: { ...e.targets, [track]: t } } : e)) })
  const names = block.exercises.map(e => exercises.get(e.exerciseId)?.name ?? '…').join(', ')

  return (
    <Animated.View layout={layout} entering={enter.item()} exiting={exit.fade}
      style={{ borderWidth: selected ? 3 : theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, overflow: 'hidden' }}>
      {/* Header: select, name and summary, fold */}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: selected ? theme.color.highlight : theme.color.shade, borderBottomWidth: open ? theme.rule : 0, borderColor: theme.color.line }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected }} accessibilityLabel={`Select block ${letter}`} onPress={onToggleSelect}
          style={{ width: 52, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 24, height: 24, borderWidth: 2, borderColor: theme.color.line, backgroundColor: selected ? theme.color.accent : theme.color.field, alignItems: 'center', justifyContent: 'center' }}>
            {selected && <Tick size={16} color={theme.color.accentText} />}
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Block ${letter}, ${kindName(block)}, ${open ? 'fold' : 'unfold'}`} onPress={onToggleOpen}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, paddingVertical: theme.space.md, paddingRight: theme.space.md }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 20, fontWeight: '800', color: selected ? theme.color.ink : theme.color.text }}>{letter} <Text style={{ fontSize: 16, fontWeight: '600', color: selected ? theme.color.ink : theme.color.text }}>· {kindName(block)}</Text>{hardest ? <Text style={{ fontSize: 14, fontWeight: '800', color: theme.color.red }}>  HARDEST</Text> : null}</Text>
            <Text numberOfLines={1} style={{ fontSize: 14, color: selected ? theme.color.ink : theme.color.muted }}>{open ? blockSummary(block) : `${blockSummary(block)} · ${names || 'empty'}`}</Text>
          </View>
          <Chevron open={open} color={selected ? theme.color.ink : undefined} />
        </Pressable>
      </View>

      {open && (
        <View style={{ padding: theme.space.md, gap: theme.space.md }}>
          <Segmented label="Block type" options={[['standard', 'Sets / superset'], ['timed', 'Tabata']] as const} value={block.kind} onChange={setKind} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.lg }}>
            {block.kind === 'standard' ? (
              <>
                <View style={{ gap: 4 }}>
                  <Caption>Rounds</Caption>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    {block.rounds !== null && <NumberInput label="Rounds" width={60} value={block.rounds} onChange={n => onChange({ ...block, rounds: Math.max(1, n) })} />}
                    <Button kind="ghost" label={block.rounds === null ? 'Open ✓' : 'Open'} accessibilityLabel="Open-ended rounds" onPress={() => onChange({ ...block, rounds: block.rounds === null ? 3 : null })} />
                  </View>
                </View>
                {block.exercises.length > 1 && (
                  <View style={{ gap: 4 }}><Caption>Between exercises</Caption><NumberInput label="Rest between exercises" unit="s" value={block.restBetweenSec} onChange={restBetweenSec => onChange({ ...block, restBetweenSec })} /></View>
                )}
                <View style={{ gap: 4 }}><Caption>Rest after a round</Caption><NumberInput label="Rest after a round" unit="s" value={block.restAfterRoundSec} onChange={restAfterRoundSec => onChange({ ...block, restAfterRoundSec })} /></View>
              </>
            ) : (
              <>
                <View style={{ gap: 4 }}><Caption>Intervals</Caption><NumberInput label="Intervals" width={60} value={block.rounds} onChange={rounds => onChange({ ...block, rounds: Math.max(1, rounds) })} /></View>
                <View style={{ gap: 4 }}><Caption>Work</Caption><NumberInput label="Work" unit="s" width={60} value={block.workSec} onChange={workSec => onChange({ ...block, workSec })} /></View>
                <View style={{ gap: 4 }}><Caption>Rest</Caption><NumberInput label="Rest" unit="s" width={60} value={block.restSec} onChange={restSec => onChange({ ...block, restSec })} /></View>
              </>
            )}
          </View>

          {!last && (
            <View style={{ gap: 4 }}>
              <Caption>Rest before the next block</Caption>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {block.restAfterBlockSec !== undefined && <NumberInput label="Rest before the next block" unit="s" value={block.restAfterBlockSec} onChange={restAfterBlockSec => onChange({ ...block, restAfterBlockSec })} />}
                <Button kind="ghost" label={block.restAfterBlockSec === undefined ? 'Workout default ✓' : 'Workout default'} accessibilityLabel="Use the workout's rest between blocks"
                  onPress={() => onChange({ ...block, restAfterBlockSec: block.restAfterBlockSec === undefined ? 120 : undefined })} />
              </View>
            </View>
          )}

          <View style={{ gap: theme.space.sm }}>
            {block.exercises.map((be, ei) => {
              const ex = exercises.get(be.exerciseId)
              const exOpen = openEx.has(ei)
              const tracks = ORDER.filter(t => ex?.tracks.includes(t))
              return (
                <Animated.View key={`${be.exerciseId}-${ei}`} layout={layout} entering={enter.item()} exiting={exit.fade}
                  style={{ borderLeftWidth: 5, borderColor: theme.color.line, backgroundColor: exOpen ? theme.color.field : 'transparent' }}>
                  <View style={{ flexDirection: 'row' }}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: exOpen }} accessibilityLabel={`${ex?.name ?? 'Exercise'}, ${targetSummary(be.targets, tracks)}`} onPress={() => toggleEx(ei)}
                    style={({ pressed }) => ({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, minHeight: 56, paddingHorizontal: theme.space.sm, backgroundColor: pressed ? theme.color.soft : 'transparent' })}>
                    <Text style={{ fontSize: 14, fontWeight: '800', color: theme.color.muted, width: 26 }}>{letter}{ei + 1}</Text>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 17, fontWeight: '700' }}>{ex?.name ?? '…'}</Text>
                      {block.kind === 'standard' && <Text style={{ fontSize: 14, color: theme.color.muted, fontVariant: ['tabular-nums'] }}>{targetSummary(be.targets, tracks)}</Text>}
                      {(() => {
                        const e = bests?.[be.exerciseId] && ex && effort(plannedSet(tracked(be.targets, ex.tracks)), bests[be.exerciseId])
                        return e && e > 1 ? <Text style={{ fontSize: 14, fontWeight: '700', color: theme.color.red }}>{Math.round(e * 100)}% of your best: a new best</Text> : null
                      })()}
                    </View>
                    <Chevron open={exOpen} />
                  </Pressable>
                  <AnimationButton exercise={ex} compact />
                  </View>
                  {exOpen && (
                    <View style={{ padding: theme.space.sm, paddingTop: 0, gap: theme.space.md }}>
                      {block.kind === 'standard' && tracks.map(t => (
                        <TargetEditor key={t} label={TRACK[t][0]} unit={TRACK[t][1]} decimal={t === 'weight' || t === 'distance'} target={be.targets[t]} allowFailure={t === 'reps' || t === 'time'} onChange={v => setTarget(ei, t, v)} />
                      ))}
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                        <Button kind="secondary" label="Swap" accessibilityLabel={`Swap ${ex?.name ?? 'exercise'}`} disabled={!ex} onPress={() => onSwap(ei)} />
                        <Button kind="ghost" label="Move up" disabled={ei === 0} onPress={() => { setOpenEx(new Set()); onChange({ ...block, exercises: move(block.exercises, ei, -1) }) }} />
                        <Button kind="ghost" label="Move down" disabled={ei === block.exercises.length - 1} onPress={() => { setOpenEx(new Set()); onChange({ ...block, exercises: move(block.exercises, ei, 1) }) }} />
                        <Button kind="ghost" label="Remove" accessibilityLabel={`Remove ${ex?.name ?? 'exercise'}`} onPress={() => { setOpenEx(new Set()); onChange({ ...block, exercises: block.exercises.filter((_, i) => i !== ei) }) }} />
                      </View>
                    </View>
                  )}
                </Animated.View>
              )
            })}
            <Button kind="secondary" label={block.exercises.length ? '+ Add exercise (superset)' : '+ Add exercise'} onPress={onAddExercise} />
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, borderTopWidth: theme.rule / 2, borderColor: theme.color.line, paddingTop: theme.space.sm }}>
            <Button kind="ghost" label="Duplicate" onPress={onDuplicate} />
            <Button kind="ghost" label="Move up" disabled={first} onPress={() => onMove(-1)} />
            <Button kind="ghost" label="Move down" disabled={last} onPress={() => onMove(1)} />
            <Button kind="ghost" label="Remove block" onPress={onRemove} />
          </View>
        </View>
      )}
    </Animated.View>
  )
}
