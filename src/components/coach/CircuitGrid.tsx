import { ScrollView, StyleSheet, View } from 'react-native'
import Svg, { Line, Path } from 'react-native-svg'
import { Text } from '@/components/ui/Text'
import type { Grid } from '@/lib/circuit'
import { theme } from '@/theme'


/**
 * The circuit ruled as a logbook table: exercises down, rounds across. Done sets are struck through, the current
 * one bracketed and highlighted, an open block's next round drawn dashed.
 */
/** A pencil stroke through a done set: overshoots the figures and rises a few degrees, like a hand strike. */
const Strike = () => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
      <Line x1={4} y1={23} x2={96} y2={18} stroke={theme.color.text} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  </View>
)

/** Highlighter wash: a ragged-edged swipe of yellow behind the current set. */
const Wash = () => (
  <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%" viewBox="0 0 100 40" preserveAspectRatio="none">
      <Path d="M3 9 Q20 5 40 8 T78 6 L97 8 Q99 20 96 33 Q70 36 48 33 T5 34 Q1 22 3 9 Z" fill={theme.color.highlight} opacity={0.9} />
    </Svg>
  </View>
)

export function CircuitGrid({ grid, names, big, currentLabel }: { grid: Grid; names: Map<string, string>; big?: boolean; currentLabel?: string }) {
  const h = big ? 52 : 40
  const NAME_W = big ? 124 : 104
  const CELL_W = big ? 84 : 78 // three rounds fit a folded phone without scrolling
  const fs = big ? 19 : 16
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
            <Text style={{ fontSize: 15, fontWeight: '600' }}>Exercise</Text>
          </View>
          {Array.from({ length: grid.rounds }, (_, i) => (
            <View key={i} style={[cellStyle(i), { height: 34 }]}>
              <Text style={{ fontSize: 15, fontWeight: '600' }}>{i + 1}</Text>
            </View>
          ))}
        </View>
        {grid.rows.map((row, r) => (
          <View key={`${row.exerciseId}-${r}`} style={{ flexDirection: 'row', borderTopWidth: r ? theme.rule / 2 : 0, borderColor: theme.color.line }}>
            <View style={{ width: NAME_W, height: h, justifyContent: 'center', paddingHorizontal: theme.space.sm }}>
              <Text numberOfLines={1} style={{ fontSize: fs, fontWeight: '500' }}>{names.get(row.exerciseId) ?? '…'}</Text>
            </View>
            {row.cells.map((c, i) => {
              const now = grid.current?.row === r && grid.current.round === i + 1
              return (
                <View key={i} style={cellStyle(i)}>
                  {now ? (
                    <View style={{ width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel={`Current set${currentLabel ? `, ${currentLabel}` : ''}`}>
                      <Wash />
                      <Text numberOfLines={1} style={{ fontSize: fs - 2, fontWeight: '700', color: theme.color.ink }}>[{c ?? currentLabel ?? '·'}]</Text>
                    </View>
                  ) : c ? (
                    <View accessibilityLabel={`Done, ${c}`} style={{ paddingHorizontal: 2 }}>
                      <Text style={{ fontSize: fs }}>{c}</Text>
                      <Strike />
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
