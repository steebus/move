import { ScrollView, View } from 'react-native'
import { Text } from '@/components/ui/Text'
import type { Grid } from '@/lib/circuit'
import { theme } from '@/theme'


/**
 * The circuit as a scoreboard: exercises down, rounds across. Done sets fill cobalt-soft, the current one sits on a
 * volt pill, an open block's next round is drawn dashed. Sized to read from the bench.
 */
export function CircuitGrid({ grid, names, big, currentLabel }: { grid: Grid; names: Map<string, string>; big?: boolean; currentLabel?: string }) {
  const h = big ? 60 : 50
  const NAME_W = big ? 150 : 118
  const CELL_W = big ? 96 : 76 // three rounds fit a folded phone without scrolling
  const fs = big ? 22 : 18
  const cellStyle = (i: number) => ({
    width: CELL_W, height: h, alignItems: 'center' as const, justifyContent: 'center' as const,
    borderLeftWidth: theme.rule, borderColor: theme.color.line,
    borderStyle: grid.open && i === grid.rounds - 1 ? ('dashed' as const) : ('solid' as const),
  })
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityLabel="Circuit progress" style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'flex-start' }}>
      <View style={{ borderWidth: theme.rule, borderColor: theme.color.line }}>
        <View style={{ flexDirection: 'row', borderBottomWidth: theme.rule, borderColor: theme.color.line }}>
          <View style={{ width: NAME_W, height: 34, justifyContent: 'center', paddingHorizontal: theme.space.sm }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: theme.color.muted }}>Exercise</Text>
          </View>
          {Array.from({ length: grid.rounds }, (_, i) => (
            <View key={i} style={[cellStyle(i), { height: 34 }]}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: theme.color.muted }}>{i + 1}</Text>
            </View>
          ))}
        </View>
        {grid.rows.map((row, r) => (
          <View key={`${row.exerciseId}-${r}`} style={{ flexDirection: 'row', borderTopWidth: r ? theme.rule / 2 : 0, borderColor: theme.color.line }}>
            <View style={{ width: NAME_W, height: h, justifyContent: 'center', paddingHorizontal: theme.space.sm }}>
              <Text numberOfLines={1} style={{ fontSize: fs, fontWeight: '600' }}>{names.get(row.exerciseId) ?? '…'}</Text>
            </View>
            {row.cells.map((c, i) => {
              const now = grid.current?.row === r && grid.current.round === i + 1
              return (
                <View key={i} style={cellStyle(i)}>
                  {now ? (
                    <View style={{ position: 'absolute', top: 5, bottom: 5, left: 5, right: 5, borderRadius: theme.radius.sm, backgroundColor: theme.color.highlight, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`Current set${currentLabel ? `, ${currentLabel}` : ''}`}>
                      <Text numberOfLines={1} style={{ fontSize: fs - 2, fontWeight: '800', color: theme.color.ink }}>{c ?? currentLabel ?? '·'}</Text>
                    </View>
                  ) : c ? (
                    <View accessibilityLabel={`Done, ${c}`} style={{ position: 'absolute', top: 5, bottom: 5, left: 5, right: 5, borderRadius: theme.radius.sm, backgroundColor: theme.color.soft, alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: fs, fontWeight: '700', color: theme.color.accent, fontVariant: ['tabular-nums'] }}>{c}</Text>
                    </View>
                  ) : null}
                </View>
              )
            })}
          </View>
        ))}
      </View>
    </ScrollView>
  )
}
