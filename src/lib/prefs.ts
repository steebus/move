import AsyncStorage from '@react-native-async-storage/async-storage'
import { useCallback, useEffect, useState } from 'react'

// Small choices kept on this device. Equipment is also in Convex, which wins (src/components/workout/TrainWith.tsx). One listener set, so every screen showing a choice follows it.
type Prefs = {
  coachAnimations: boolean
  body: 'male' | 'female'
  trainWith: 'gym' | 'mine' | 'bodyweight' // what generated workouts may use
  gear: string[] | null // "mine": the equipment ticked (names from src/lib/equipment.ts); null = never set, so everything
}
const DEFAULTS: Prefs = { coachAnimations: false, body: 'male', trainWith: 'gym', gear: null }
const KEY = 'move.prefs'

let current: Prefs = DEFAULTS
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()
const read = () => (loading ??= AsyncStorage.getItem(KEY).then(raw => {
  if (raw) current = { ...current, ...JSON.parse(raw) }
  listeners.forEach(l => l())
}).catch(() => {}))

/** Every choice, once read from the device. */
export const loadPrefs = () => read().then(() => current)

export function usePref<K extends keyof Prefs>(key: K): [Prefs[K], (v: Prefs[K]) => void] {
  const [value, setValue] = useState(current[key])
  useEffect(() => {
    const sync = () => setValue(current[key])
    listeners.add(sync)
    void read()
    sync()
    return () => { listeners.delete(sync) }
  }, [key])
  const set = useCallback((v: Prefs[K]) => {
    current = { ...current, [key]: v }
    listeners.forEach(l => l())
    void AsyncStorage.setItem(KEY, JSON.stringify(current)).catch(() => {})
  }, [key])
  return [value, set]
}
