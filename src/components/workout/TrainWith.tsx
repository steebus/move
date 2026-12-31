import { useMutation, useQuery } from 'convex/react'
import { useCallback, useEffect, useMemo } from 'react'
import { View } from 'react-native'
import { api } from '../../../convex/_generated/api'
import type { Id } from '../../../convex/_generated/dataModel'
import { Chip } from '@/components/ui/Chip'
import { Label } from '@/components/ui/Field'
import { Segmented } from '@/components/ui/Segmented'
import { Text } from '@/components/ui/Text'
import { offers } from '@/lib/activity'
import { allGear, usableWith } from '@/lib/equipment'
import { loadPrefs, usePref } from '@/lib/prefs'
import { theme } from '@/theme'

type Ex = { name: string; equipment: string; activity?: 'workout' | 'run' | 'climb' }

/** Your choice from Convex, so agents and your other devices see it; this device's copy fills in until it loads. */
function useEquipment() {
  const saved = useQuery(api.equipment.get, {})
  const [where, setWhere] = usePref('trainWith')
  const [gear, setGear] = usePref('gear')
  const send = useMutation(api.equipment.save).withOptimisticUpdate((store, choice) => {
    const row = store.getQuery(api.equipment.get, {})
    store.setQuery(api.equipment.get, {}, { _id: 'new' as Id<'equipment'>, _creationTime: 0, ...row, ...choice })
  })
  const now = { trainWith: saved?.trainWith ?? where, gear: saved ? saved.gear : gear }
  const save = (change: Partial<typeof now>) => {
    const next = { ...now, ...change }
    setWhere(next.trainWith)
    setGear(next.gear)
    void send(next)
  }
  return { ...now, save }
}

/** Mounted once: a choice made on this device before it was kept in Convex goes up, unless there's one there already. */
export function UploadEquipment() {
  const none = useQuery(api.equipment.get, {}) === null
  const send = useMutation(api.equipment.save)
  useEffect(() => {
    if (none) void loadPrefs().then(({ trainWith, gear }) => { if (trainWith !== 'gym' || gear) void send({ trainWith, gear }) })
  }, [none, send])
  return null
}

/** What you're training with, and whether an exercise can be done with it. */
export function useTrainWith() {
  const { trainWith: where, gear } = useEquipment()
  const usable = useCallback((e: Ex) => usableWith({ trainWith: where, gear }, e), [where, gear])
  return { where, usable }
}

/** The whole gym, only what you tick, or nothing at all. The ticks are remembered. */
export function TrainWith({ library }: { library: Ex[] | undefined }) {
  const { trainWith: where, gear, save } = useEquipment()
  const setWhere = (trainWith: typeof where) => save({ trainWith })
  const setGear = (next: string[]) => save({ gear: next })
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
