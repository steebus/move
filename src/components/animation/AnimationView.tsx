import { Feather } from '@expo/vector-icons'
import { lazy, Suspense, useCallback, useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { Button } from '@/components/ui/Button'
import { Segmented } from '@/components/ui/Segmented'
import { Text } from '@/components/ui/Text'
import { type Animation, ANIMATION_DATA } from '@/lib/animations'
import { usePref } from '@/lib/prefs'
import { useMotion } from '@/motion'
import { theme } from '@/theme'
import type { PlayerState } from './Player'

// Split out on the web, so three.js only downloads once an animation is opened.
const Player = lazy(() => import('./Player'))

/** An exercise moving in 3D, muscles lit. Drag sideways to turn it. It keeps its place when `animation` changes. */
export function AnimationView({ animation, height = 320 }: { animation: Animation; height?: number }) {
  const { reduce } = useMotion()
  const [body, setBody] = usePref('body')
  const [playing, setPlaying] = useState(!reduce) // reduce-motion: a still figure until you press play
  const [slow, setSlow] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<{ id: string; state: PlayerState }>({ id: '', state: 'loading' })
  const onState = useCallback(async (id: string, s: PlayerState) => setState({ id, state: s }), [])
  const now = state.id === animation.id ? state.state : 'loading'

  return (
    <View style={{ gap: theme.space.sm }}>
      <View accessible accessibilityRole="image" accessibilityLabel={`${animation.name}, shown in 3D`}
        style={{ height, borderRadius: theme.radius.md, overflow: 'hidden', backgroundColor: theme.color.shade }}>
        <Suspense fallback={null}>
          <Player id={animation.id} shares={animation.shares} sex={body} data={ANIMATION_DATA} playing={playing} speed={slow ? 0.5 : 1}
            accent={theme.color.red} attempt={attempt} onState={onState}
            dom={{ scrollEnabled: false, style: { flex: 1, backgroundColor: 'transparent' } }} />
        </Suspense>
        {now === 'loading' && (
          <View pointerEvents="none" style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={theme.color.accent} />
          </View>
        )}
        {now === 'failed' && (
          <View style={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', gap: theme.space.sm, padding: theme.space.lg, backgroundColor: theme.color.shade }}>
            <Text style={{ textAlign: 'center' }}>Couldn't load the animation. It needs a connection the first time.</Text>
            <Button kind="secondary" label="Try again" onPress={() => setAttempt(a => a + 1)} />
          </View>
        )}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.space.sm }}>
        <Pressable accessibilityRole="button" accessibilityLabel={playing ? 'Pause the animation' : 'Play the animation'} onPress={() => setPlaying(!playing)}
          style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? theme.color.soft : theme.color.shade })}>
          <Feather name={playing ? 'pause' : 'play'} size={20} color={theme.color.accent} />
        </Pressable>
        <Segmented label="Speed" value={slow ? 'half' : 'full'} onChange={v => setSlow(v === 'half')} options={[['full', '1×'], ['half', '½×']]} />
        <Segmented label="Body" value={body} onChange={setBody} options={[['male', 'Male'], ['female', 'Female']]} />
      </View>
    </View>
  )
}
