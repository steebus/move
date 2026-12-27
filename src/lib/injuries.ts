import { exerciseKind } from './activity'
import { AREA_LABELS, type Area, MUSCLE_LABELS, type Muscle } from './muscles'

export const FINGER_NAMES = ['thumb', 'index', 'middle', 'ring', 'little'] as const
export type FingerName = (typeof FINGER_NAMES)[number]
export type Side = 'left' | 'right'
/** One finger of one hand, e.g. 'left-ring'. */
export type Finger = `${Side}-${FingerName}`
export const FINGERS = (['left', 'right'] as const).flatMap(s => FINGER_NAMES.map(f => `${s}-${f}` as Finger))

/** Which side the picked fingers are on. No fingers = the whole of whatever side was chosen, so `fallback`. */
export function sideOf(fingers: readonly string[], fallback: Side | 'both'): Side | 'both' {
  const left = fingers.some(f => f.startsWith('left')), right = fingers.some(f => f.startsWith('right'))
  return left && right ? 'both' : left ? 'left' : right ? 'right' : fallback
}

/** "Left ring & middle fingers, right thumb" */
export function fingersLabel(fingers: readonly string[]): string {
  const hand = (side: Side) => {
    const names = FINGER_NAMES.filter(f => fingers.includes(`${side}-${f}`))
    const plain = names.filter(f => f !== 'thumb')
    const parts = [plain.length ? `${plain.join(' & ')} ${plain.length === 1 ? 'finger' : 'fingers'}` : '', names.includes('thumb') ? 'thumb' : ''].filter(Boolean)
    return parts.length ? `${side} ${parts.join(' & ')}` : ''
  }
  const text = [hand('left'), hand('right')].filter(Boolean).join(', ')
  return text && text[0].toUpperCase() + text.slice(1)
}

type Injury = { kind?: string; muscle: string; side: string; severity: number; fingers?: readonly string[]; resolvedOn?: string }

/** Where an injury is, in words: "Left ring finger", "Knees (right)". */
export const placeLabel = (i: Injury) => i.fingers?.length ? fingersLabel(i.fingers) : `${AREA_LABELS[i.muscle as Area] ?? i.muscle}${i.side !== 'both' ? ` (${i.side})` : ''}`

type Ex = { equipment: string; activity?: 'workout' | 'run' | 'climb'; primaryMuscles: string[]; secondaryMuscles: string[] }

/**
 * Whether an exercise is hard on a hurt hand or finger. A niggle rules out the hangboard and campus board, where the
 * fingers take everything; anything worse, all climbing and grip work too (forearms as a primary muscle).
 */
function gripRisk(e: Ex, severity: number) {
  if (e.equipment === 'Hangboard' || e.equipment === 'Campus board') return true
  return severity >= 2 && (exerciseKind(e) === 'climb' || e.primaryMuscles.includes('forearm'))
}

/** The current injuries an exercise would load, in words. Empty = clear. */
export function soreFrom(e: Ex, injuries: readonly Injury[]): string[] {
  const out = injuries.filter(i => !i.resolvedOn && i.kind !== 'sickness').flatMap(i => {
    if (i.muscle === 'hands') return gripRisk(e, i.severity) ? [placeLabel(i)] : []
    return [...e.primaryMuscles, ...e.secondaryMuscles].includes(i.muscle) ? [MUSCLE_LABELS[i.muscle as Muscle] ?? i.muscle] : []
  })
  return [...new Set(out)]
}
