import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, type ScrollViewInstance, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import { type Grid, type Logged, shortSet } from '@/lib/circuit'
import { useMotion } from '@/motion'
import { theme } from '@/theme'

const HEAD = 24
const tight = (s: string) => s.replace(' × ', '×')

/**
 * The workout as a scoreboard: exercises down, rounds across. Done sets fill cobalt-soft (tap one to change it), the
 * current one sits on a volt pill, an open block's next round is drawn dashed. The names stay put while the rounds
 * scroll sideways; up to three fill the width. Taller than `maxHeight`, the rows scroll too, following the current one.
 */
export function WorkoutGrid<S extends Logged>({ grid, names, big, currentLabel, maxHeight, onEdit }: {
  grid: Grid<S>; names: Map<string, string>; big?: boolean; currentLabel?: string; maxHeight: number; onEdit: (set: S) => void
}) {
  const { reduce } = useMotion()
  const [width, setWidth] = useState(0)
  const down = useRef<ScrollViewInstance>(null)
  const across = useRef<ScrollViewInstance>(null)
  const h = big ? 48 : 40
  const fs = big ? 17 : 14
  const nameW = big ? 140 : 116
  const cellW = width && Math.max(big ? 88 : 64, (width - nameW - 2) / (grid.rounds <= 3 ? Math.max(1, grid.rounds) : 3.5))
  const { row, round } = grid.current ?? {}
  useEffect(() => {
    if (row === undefined || round === undefined || !cellW) return
    down.current?.scrollTo({ y: (row - 1) * h, animated: !reduce })
    across.current?.scrollTo({ x: (round - 2) * cellW, animated: !reduce })
  }, [row, round, cellW, h, reduce])

  const line = (r: number) => ({ height: h, borderTopWidth: grid.rows[r].startsBlock ? theme.rule : theme.rule / 2, borderColor: grid.rows[r].startsBlock && r ? theme.color.outline : theme.color.line })
  const pill = { position: 'absolute', top: 3, bottom: 3, left: 3, right: 3, borderRadius: theme.radius.sm, alignItems: 'center', justifyContent: 'center' } as const
  return (
    <View onLayout={e => setWidth(e.nativeEvent.layout.width)} accessibilityLabel="Sets and rounds"
      style={{ maxHeight, borderWidth: theme.rule, borderColor: theme.color.line, borderRadius: theme.radius.sm, overflow: 'hidden' }}>
      <ScrollView ref={down} nestedScrollEnabled showsVerticalScrollIndicator={false} style={{ flexGrow: 0 }}>
        <View style={{ flexDirection: 'row' }}>
          <View style={{ width: nameW }}>
            <View style={{ height: HEAD, justifyContent: 'center', paddingHorizontal: theme.space.sm }}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: theme.color.muted }}>Exercise</Text>
            </View>
            {grid.rows.map((r, i) => (
              <View key={r.key} style={[line(i), { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: theme.space.sm }]}>
                {!!r.label && <Text style={{ fontSize: 11, fontWeight: '800', color: theme.color.muted }}>{r.label}</Text>}
                <Text numberOfLines={2} style={{ flex: 1, fontSize: fs - 1, lineHeight: fs + 2, fontWeight: i === row ? '800' : '600' }}>{names.get(r.exerciseId) ?? '…'}</Text>
              </View>
            ))}
          </View>
          <ScrollView ref={across} horizontal nestedScrollEnabled showsHorizontalScrollIndicator={false}>
            <View>
              <View style={{ flexDirection: 'row' }}>
                {Array.from({ length: grid.rounds }, (_, i) => (
                  <View key={i} style={{ width: cellW, height: HEAD, alignItems: 'center', justifyContent: 'center', borderLeftWidth: theme.rule, borderColor: theme.color.line }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: theme.color.muted }}>{i + 1}</Text>
                  </View>
                ))}
              </View>
              {grid.rows.map((r, ri) => (
                <View key={r.key} style={[line(ri), { flexDirection: 'row' }]}>
                  {Array.from({ length: grid.rounds }, (_, i) => {
                    const c = r.cells[i]
                    const now = ri === row && round === i + 1
                    const text = c ? tight(shortSet(c)) : now ? tight(currentLabel ?? '·') : ''
                    const name = names.get(r.exerciseId) ?? 'exercise'
                    return (
                      <View key={i} style={{ width: cellW, borderLeftWidth: theme.rule, borderColor: theme.color.line, borderStyle: r.openRound === i + 1 ? 'dashed' : 'solid', backgroundColor: c === undefined ? theme.color.shade : undefined }}>
                        {(c || now) && (
                          <Pressable disabled={!c} onPress={() => c && onEdit(c)} accessibilityRole={c ? 'button' : undefined}
                            accessibilityLabel={c ? `${name}, round ${i + 1}, ${text}. Change it` : `Current set, ${text}`}
                            style={({ pressed }) => [pill, { backgroundColor: now ? theme.color.highlight : theme.color.soft, opacity: pressed ? 0.6 : 1 }]}>
                            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={{ fontSize: fs, fontWeight: '700', color: now ? theme.color.ink : theme.color.accent, fontVariant: ['tabular-nums'] }}>{text}</Text>
                          </Pressable>
                        )}
                      </View>
                    )
                  })}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  )
}
