import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, Line } from 'react-native-svg'
import { Text } from '@/components/ui/Text'
import type { Spot } from '@/lib/progress'
import { display, theme } from '@/theme'

const H = 240
const PAD = { l: 44, r: 20, t: 20, b: 44 }
const HIT = 32
const round = (v: number) => Math.round(v * 10) / 10
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const tick = { position: 'absolute', fontSize: 13, color: theme.color.muted, fontVariant: ['tabular-nums'] } as const

/** Weight against reps, a dot for each pairing logged: bigger the more sets it stands for, volt for the latest session. */
export function RepWeightChart({ spots }: { spots: Spot[] }) {
  const [w, setW] = useState(0)
  const [sel, setSel] = useState<string | null>(null)
  if (!spots.length) return null
  const reps = spots.map(s => s.reps), weights = spots.map(s => s.weight)
  const r0 = Math.min(...reps), r1 = Math.max(...reps)
  const lo = Math.min(...weights), hi = Math.max(...weights)
  const x0 = r0 - 0.5, x1 = r1 + 0.5
  const pad = (hi - lo || 10) * 0.1
  const x = (r: number) => PAD.l + ((r - x0) / (x1 - x0)) * (w - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - (v - lo + pad) / (hi - lo + 2 * pad)) * (H - PAD.t - PAD.b)
  const every = Math.max(1, Math.ceil((r1 - r0 + 1) / 8))
  const xTicks = Array.from({ length: Math.floor((r1 - r0) / every) + 1 }, (_, i) => r0 + i * every)
  const yTicks = lo === hi ? [lo] : [lo, (lo + hi) / 2, hi]
  const size = (n: number) => Math.min(10, 4 + Math.sqrt(n))
  const id = (s: Spot) => `${s.reps}|${s.weight}`
  const shown = spots.find(s => id(s) === sel)
  // Latest session last, so its dots sit on top.
  const drawn = [...spots].sort((a, b) => Number(a.latest) - Number(b.latest))

  return (
    <View style={{ gap: theme.space.sm }}>
      <Text accessibilityRole="header" style={display(26)}>Weight and reps</Text>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: H, borderWidth: theme.rule, borderColor: theme.color.line }}>
        {w > 0 && (
          <>
            <Svg width={w} height={H} style={{ position: 'absolute', top: 0, left: 0 }}>
              {yTicks.map(t => <Line key={t} x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={theme.color.grid} strokeWidth={1} />)}
              {drawn.map(s => (
                <Circle key={id(s)} cx={x(s.reps)} cy={y(s.weight)} r={size(s.count) + (id(s) === sel ? 2 : 0)}
                  fill={s.latest ? theme.color.highlight : theme.color.accent} stroke={s.latest || id(s) === sel ? theme.color.text : theme.color.bg} strokeWidth={2} />
              ))}
            </Svg>
            {yTicks.map(t => <Text key={t} style={[tick, { left: 4, top: y(t) - 10 }]}>{round(t)}</Text>)}
            {xTicks.map(t => <Text key={t} style={[tick, { left: x(t) - 16, width: 32, textAlign: 'center', bottom: 22 }]}>{t}</Text>)}
            <Text style={[tick, { left: 4, top: 0 }]}>kg</Text>
            <Text style={[tick, { left: PAD.l, right: PAD.r, textAlign: 'center', bottom: 3 }]}>Reps</Text>
            {drawn.map(s => (
              <Pressable key={id(s)} accessibilityRole="button"
                accessibilityLabel={`${s.reps} reps at ${s.weight} kg, ${s.count} ${s.count === 1 ? 'set' : 'sets'}, last ${day(s.last)}`}
                onHoverIn={() => setSel(id(s))} onHoverOut={() => setSel(null)} onPress={() => setSel(id(s))}
                style={{ position: 'absolute', left: x(s.reps) - HIT / 2, top: y(s.weight) - HIT / 2, width: HIT, height: HIT }} />
            ))}
          </>
        )}
      </View>
      {shown ? (
        <Text style={{ fontSize: 16, fontVariant: ['tabular-nums'] }}>
          <Text style={{ fontWeight: '700' }}>{shown.reps} × {shown.weight} kg</Text>: {shown.count} {shown.count === 1 ? 'set' : 'sets'}, last {day(shown.last)}
        </Text>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.space.sm }}>
          <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 2, borderColor: theme.color.text, backgroundColor: theme.color.highlight }} />
          <Text style={{ fontSize: 16 }}>Latest session. Bigger dots are more sets.</Text>
        </View>
      )}
    </View>
  )
}
