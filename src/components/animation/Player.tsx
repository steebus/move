'use dom'
import { useEffect, useRef } from 'react'
import { ExercisePlayer } from '@/vendor/exercise-player'

export type PlayerState = 'loading' | 'ready' | 'failed'

/**
 * The 3D figure, drawn with WebGL: straight on the page on the web, in a WebView on Android (an Expo DOM component).
 * Keep it mounted and change `id` to move to another exercise: the body and the GPU context are reused.
 */
export default function Player({ id, sex, shares, data, playing, speed, accent, attempt, onState }: {
  id: string; sex: 'male' | 'female'; shares: number[]; data: string; playing: boolean; speed: number; accent: string
  attempt: number // raise it to try a failed download again
  onState: (id: string, state: PlayerState) => Promise<void>
  dom?: import('expo/dom').DOMProps
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const player = useRef<ExercisePlayer | null>(null)
  // Callbacks and settings are read when a load ends, which may be after they changed.
  const live = useRef({ playing, onState })
  useEffect(() => { live.current = { playing, onState } })

  useEffect(() => {
    if (!canvas.current) return
    const p = new ExercisePlayer(canvas.current, { data, accent })
    player.current = p
    // The phone switching away mid-play: stop drawing, carry on when it's back.
    const visible = () => { if (document.hidden) p.pause(); else if (live.current.playing) p.play() }
    document.addEventListener('visibilitychange', visible)
    return () => { document.removeEventListener('visibilitychange', visible); player.current = null; p.dispose() }
  }, [data, accent])

  useEffect(() => {
    const p = player.current
    if (!p) return
    let stale = false
    const say = (s: PlayerState) => { if (!stale) void live.current.onState(id, s) }
    say('loading')
    p.load(id, sex, shares).then(shown => { if (shown) say('ready') }, () => say('failed'))
    return () => { stale = true }
    // `shares` belong to the id; a new array with the same id mustn't reload it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, sex, attempt, data, accent])

  useEffect(() => { if (playing) player.current?.play(); else player.current?.pause() }, [playing])
  useEffect(() => { if (player.current) player.current.speed = speed }, [speed])

  return <canvas ref={canvas} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', touchAction: 'pan-y' }} />
}
