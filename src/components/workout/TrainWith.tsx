import { useCallback, useMemo } from 'react'
import { View } from 'react-native'
import { Chip } from '@/components/ui/Chip'
import { Label } from '@/components/ui/Field'
import { Segmented } from '@/components/ui/Segmented'
import { Text } from '@/components/ui/Text'
import { offers } from '@/lib/activity'
import { allGear, canDo } from '@/lib/equipment'
import { atPlace } from '@/lib/places'
import { usePref } from '@/lib/prefs'
import { theme } from '@/theme'

type Ex = { name: string; equipment: string; activity?: 'workout' | 'run' | 'climb' }

/** What you're training with, kept on this device, and whether an exercise can be done with it. */
export function useTrainWith() {
  const [where] = usePref('trainWith')
  const [gear] = usePref('gear')
  const usable = useCallback((e: Ex) => (where === 'mine' ? !gear || canDo(e, gear) : atPlace(where, e.equipment)), [where, gear])
  return { where, usable }
}

/** The whole gym, only what you tick, or nothing at all. The ticks are remembered. */
export function TrainWith({ library }: { library: Ex[] | undefined }) {
  const [where, setWhere] = usePref('trainWith')
  const [gear, setGear] = usePref('gear')
  const all = useMemo(() => allGear((library ?? []).filter(e => offers('workout', e))), [library])
  const have = gear ?? all
  return (
    <View style={{ gap: theme.space.sm }}>
      <Label>Equipment</Label>
      <Segmented label="Equipment" value={where} onChange={setWhere} options={[['gym', 'Full gym'], ['mine', 'My equipment'], ['bodyweight', 'Bodyweight']]} />
      {where === 'mine' ? <>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ flex: 1, fontSize: 15, color: theme.color.muted }}>Tick what you have. It's remembered.</Text>
          <Chip label="All" selected={all.every(g => have.includes(g))} onPress={() => setGear(all)} />
          <Chip label="None" selected={have.length === 0} onPress={() => setGear([])} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.space.sm }}>
          {all.map(g => <Chip key={g} label={g} selected={have.includes(g)} onPress={() => setGear(have.includes(g) ? have.filter(x => x !== g) : [...have, g])} />)}
        </View>
      </> : (
        <Text style={{ fontSize: 15, color: theme.color.muted }}>{where === 'gym' ? 'Anything in the gym.' : 'Bodyweight exercises only.'}</Text>
      )}
    </View>
  )
}
