import { useState } from 'react'
import { Pressable, View } from 'react-native'
import Svg, { Circle, Line, Polyline } from 'react-native-svg'
import { Text } from '@/components/ui/Text'
import { METRIC_LABEL, type Metric } from '@/lib/progress'
import { theme } from '@/theme'

const H = 200
const PAD = { l: 44, r: 12, t: 14, b: 26 }
const round = (v: number) => Math.round(v * 10) / 10
const day = (t: number) => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })

/**
 * Best per session drawn as a pencil line on the page's own graph paper. The all-time best is ringed in red ballpoint.
 * Hover (web) or tap a session to read it off. The history list below is the table view.
 */
export function ProgressChart({ metric, points, label: labelOverride, unit: unitOverride, ringBest = true }: {
  metric?: Metric; points: { at: number; value: number }[]; label?: string; unit?: string; ringBest?: boolean // false where higher isn't better
}) {
  const [w, setW] = useState(0)
  const [sel, setSel] = useState<number | null>(null)
  const [label, unit] = [labelOverride ?? METRIC_LABEL[metric ?? 'e1rm'][0], unitOverride ?? METRIC_LABEL[metric ?? 'e1rm'][1]]
  if (points.length < 2) return null
  const vals = points.map(p => p.value)
  const lo = Math.min(...vals), hi = Math.max(...vals)
  const span = hi - lo || 1
  const yMin = lo - span * 0.15, yMax = hi + span * 0.15
  const t0 = points[0].at, t1 = points.at(-1)!.at
  const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0 || 1)) * (w - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.t - PAD.b)
  const best = vals.indexOf(hi)
  const ticks = [lo, (lo + hi) / 2, hi]
  const shown = sel ?? points.length - 1
  const p = points[shown]
  const change = round(points.at(-1)!.value - points[0].value)

  return (
    <View style={{ gap: theme.space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: theme.space.sm }}>
        <Text accessibilityRole="header" style={{ fontSize: 22, fontWeight: '700' }}>{label}</Text>
        <Text style={{ fontSize: 16 }}>
          {change >= 0 ? '+' : ''}{change}{unit && ` ${unit}`} over {points.length} {ringBest ? 'sessions' : 'entries'}
        </Text>
      </View>
      <View
        accessibilityRole="image"
        accessibilityLabel={`${label}, from ${round(points[0].value)} to ${round(points.at(-1)!.value)} ${unit}. Best ${round(hi)} ${unit}.`}
        onLayout={e => setW(e.nativeEvent.layout.width)}
        style={{ height: H, borderWidth: theme.rule, borderColor: theme.color.line }}>
        {w > 0 && (
          <Svg width={w} height={H} style={{ position: 'absolute', top: -theme.rule, left: -theme.rule }}>
            {ticks.map(t => <Line key={t} x1={PAD.l} x2={w - PAD.r} y1={y(t)} y2={y(t)} stroke={theme.color.grid} strokeWidth={1} />)}
            {sel !== null && <Line x1={x(p.at)} x2={x(p.at)} y1={PAD.t} y2={H - PAD.b} stroke={theme.color.muted} strokeWidth={1} strokeDasharray="3 3" />}
            <Polyline points={points.map(q => `${x(q.at)},${y(q.value)}`).join(' ')} fill="none" stroke={theme.color.text} strokeWidth={2} strokeLinejoin="round" />
            {points.map((q, i) => (
              <Circle key={q.at} cx={x(q.at)} cy={y(q.value)} r={i === shown ? 6 : 4} fill={i === shown ? theme.color.highlight : theme.color.text} stroke={theme.color.text} strokeWidth={i === shown ? 2 : 0} />
            ))}
            {ringBest && <Circle cx={x(points[best].at)} cy={y(hi)} r={11} fill="none" stroke={theme.color.red} strokeWidth={2} />}
          </Svg>
        )}
        {ticks.map(t => (
          <Text key={t} style={{ position: 'absolute', left: 4, top: y(t) - 10, fontSize: 13, color: theme.color.muted, fontVariant: ['tabular-nums'] }}>{Math.round(t)}</Text>
        ))}
        <Text style={{ position: 'absolute', left: PAD.l, bottom: 4, fontSize: 13, color: theme.color.muted }}>{day(t0)}</Text>
        <Text style={{ position: 'absolute', right: PAD.r, bottom: 4, fontSize: 13, color: theme.color.muted }}>{day(t1)}</Text>
        {/* Hit targets: one column per session, much wider than the dot. */}
        {w > 0 && (
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, flexDirection: 'row' }}>
            {points.map((q, i) => {
              const left = i === 0 ? 0 : (x(points[i - 1].at) + x(q.at)) / 2
              const right = i === points.length - 1 ? w : (x(q.at) + x(points[i + 1].at)) / 2
              return (
                <Pressable key={q.at} accessibilityLabel={`${day(q.at)}: ${round(q.value)} ${unit}`}
                  onHoverIn={() => setSel(i)} onHoverOut={() => setSel(null)} onPress={() => setSel(sel === i ? null : i)}
                  style={{ position: 'absolute', top: 0, bottom: 0, left, width: right - left }} />
              )
            })}
          </View>
        )}
      </View>
      <Text style={{ fontSize: 16, fontVariant: ['tabular-nums'] }}>
        {day(p.at)}: <Text style={{ fontWeight: '700' }}>{round(p.value)}{unit && ` ${unit}`}</Text>
        {ringBest && shown === best ? <Text style={{ color: theme.color.red, fontWeight: '700' }}>  best</Text> : null}
      </Text>
    </View>
  )
}
