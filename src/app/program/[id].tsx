import { useMutation, useQuery } from 'convex/react'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import type { Track } from '../../../convex/schema'
import { AnimationButton } from '@/components/animation/AnimationButton'
import { SuggestionCard } from '@/components/program/SuggestionCard'
import { useProgram } from '@/components/program/useProgram'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { cardStyle, Screen } from '@/components/ui/Screen'
import { Text } from '@/components/ui/Text'
import { useToast } from '@/components/ui/Toast'
import { go } from '@/components/ui/Wipe'
import { blockSummary, targetSummary } from '@/components/workout/BlockCard'
import { EquipmentButton } from '@/components/workout/EquipmentButton'
import { useLayout } from '@/layout'
import { weekLabel } from '@/lib/program'
import { display, theme } from '@/theme'

const H2 = ({ children }: { children: string }) => <Text accessibilityRole="header" style={display(30)}>{children}</Text>

/** A program: what's next in full, what the app would change, the weeks ahead, and everything you can override. */
export default function ProgramPage() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const view = useProgram(id)
  const { wide } = useLayout()
  const goTo = useMutation(api.programs.goTo)
  const setDeload = useMutation(api.programs.setDeload)
  const setActive = useMutation(api.programs.setActive)
  const undoChange = useMutation(api.programs.undoChange)
  const remove = useMutation(api.programs.remove)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const { toast, show } = useToast()
  const next = view?.next
  const ids = useMemo(() => [...new Set((next?.blocks ?? []).flatMap(b => b.exercises.map(e => e.exerciseId)))], [next?.blocks])
  const exercises = useQuery(api.exercises.many, ids.length ? { ids } : 'skip')
  const byId = new Map((exercises ?? []).map(e => [e._id as string, e]))

  if (view === undefined) return null
  if (view === null) return <Screen title="Not found" edges={['bottom']}><Text>That program doesn't exist any more.</Text></Screen>
  const { program: p, days, week, day } = view
  const jump = (position: number, to: string) => {
    const was = p.position
    void goTo({ id: p._id, position }).then(() => show(to, () => void goTo({ id: p._id, position: was })), () => show("Couldn't move it. Try again."))
  }

  const upNext = (
    <View style={[cardStyle, { padding: theme.space.xl, gap: theme.space.md }]}>
      <Text style={{ fontWeight: '700', color: theme.color.accent }}>{view.done ? 'Finished' : `Week ${week} of ${p.weeks} · session ${day + 1} of ${days.length}`}</Text>
      {view.done ? <>
        <Text style={display(36)}>All {p.weeks} weeks done</Text>
        <Button size="lg" label="Run it again" onPress={() => jump(0, 'Back to week 1')} />
      </> : !next ? <>
        <Text style={display(36)}>That workout was deleted</Text>
        <Text>Swap another in, or skip it.</Text>
        <View style={{ flexDirection: 'row', gap: theme.space.sm }}>
          <Button label="Edit program" onPress={() => go({ pathname: '/program/edit', params: { id: p._id } })} />
          <Button kind="secondary" label="Skip it" onPress={() => jump(p.position + 1, 'Skipped')} />
        </View>
      </> : <>
        <Text style={display(36)}>{next.name}</Text>
        <Text style={{ color: theme.color.muted }}>{weekLabel(p.goal, week, p.deloads)}</Text>
        {next.blocks.map((b, i) => (
          <View key={i} style={{ borderTopWidth: theme.rule, borderColor: theme.color.line, paddingTop: theme.space.sm }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: theme.color.muted }}>{blockSummary(b)}</Text>
            {b.exercises.map((e, j) => {
              const ex = byId.get(e.exerciseId)
              const note = next.notes[e.exerciseId]
              return (
                <View key={j} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 18, fontWeight: '700' }}>{ex?.name ?? '…'}</Text>
                    {ex && b.kind === 'standard' && <Text style={{ fontVariant: ['tabular-nums'] }}>{targetSummary(e.targets, ex.tracks as Track[])}</Text>}
                    {note && <Text style={{ fontSize: 15, color: theme.color.accent }}>{note}</Text>}
                  </View>
                  <AnimationButton exercise={ex} compact />
                </View>
              )
            })}
          </View>
        ))}
        {p.active
          ? <Button kind="next" size="xl" label="Start it" onPress={() => go({ pathname: '/session/coach', params: { programId: p._id } }, next.kind)} />
          : <Button size="lg" label="Make this my program" onPress={() => void setActive({ id: p._id, active: true })} />}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          <Button kind="secondary" label="Skip it" onPress={() => jump(p.position + 1, `Skipped ${next.name}`)} />
          <EquipmentButton name={next.name} blocks={next.blocks} planned />
          <Button kind="secondary" label="Edit workout" onPress={() => go({ pathname: '/workout/edit', params: { id: next.workoutId } })} />
        </View>
      </>}
    </View>
  )

  const weeks = (
    <View style={{ gap: theme.space.sm }}>
      <H2>Weeks</H2>
      <Text style={{ color: theme.color.muted }}>Tap a session to do it next. Any week can be a deload.</Text>
      {Array.from({ length: p.weeks }, (_, i) => i + 1).map(w => {
        const deload = p.deloads.includes(w)
        const past = w < week || view.done
        return (
          <View key={w} style={[cardStyle, { padding: theme.space.lg, opacity: past ? 0.6 : 1, borderColor: w === week && !view.done ? theme.color.accent : theme.color.line }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '700' }}>Week {w}</Text>
                <Text style={{ fontSize: 15, color: deload ? theme.color.accent : theme.color.muted }}>{weekLabel(p.goal, w, p.deloads)}</Text>
              </View>
              {!past && <Button kind="ghost" label={deload ? 'Train as normal' : 'Make a deload'} accessibilityLabel={`Week ${w}: ${deload ? 'train as normal' : 'make it a deload'}`}
                onPress={() => void setDeload({ id: p._id, week: w, deload: !deload })} />}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
              {days.map((d, j) => {
                const at = (w - 1) * days.length + j
                return <Chip key={j} label={`${at < p.position ? '✓ ' : ''}${d.name}`} selected={at === p.position} onPress={() => jump(at, `Next: week ${w}, ${d.name}`)} />
              })}
            </View>
          </View>
        )
      })}
    </View>
  )

  const side = (
    <View style={{ gap: theme.space.xl }}>
      {view.suggestions.map(s => <SuggestionCard key={s.key} programId={p._id} suggestion={s} />)}
      {p.changes.length > 0 && (
        <View style={{ gap: theme.space.xs }}>
          <H2>Changes you made</H2>
          {[...p.changes].reverse().map(c => (
            <View key={c.at} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space.sm, borderBottomWidth: theme.rule, borderColor: theme.color.line }}>
              <Text style={{ flex: 1 }}>{c.label}</Text>
              <Button kind="ghost" label="Undo" accessibilityLabel={`Undo: ${c.label}`} onPress={() => void undoChange({ id: p._id, at: c.at })} />
            </View>
          ))}
        </View>
      )}
    </View>
  )
  const hasSide = view.suggestions.length > 0 || p.changes.length > 0

  const manage = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
      {p.active && <Button kind="secondary" label="Pause program" onPress={() => void setActive({ id: p._id, active: false })} />}
      <Button kind={confirmDelete ? 'danger' : 'ghost'} label={confirmDelete ? 'Tap again to delete' : 'Delete program'} onPress={() => {
        if (!confirmDelete) return setConfirmDelete(true)
        void remove({ id: p._id as Id<'programs'> }).then(() => router.back())
      }} />
    </View>
  )

  return (
    <Screen title={p.name} edges={['bottom']} overlay={toast} right={<Button kind="secondary" label="Edit" onPress={() => go({ pathname: '/program/edit', params: { id: p._id } })} />}>
      {wide ? (
        <View style={{ flexDirection: 'row', gap: theme.space.xl, alignItems: 'flex-start' }}>
          <View style={{ flex: 1, minWidth: 0, gap: theme.space.xl }}>{upNext}{hasSide && side}</View>
          <View style={{ flex: 1, minWidth: 0 }}>{weeks}</View>
        </View>
      ) : <>{upNext}{hasSide && side}{weeks}</>}
      {manage}
    </Screen>
  )
}
