import { requireOptionalNativeModule } from 'expo'

export type LiveUpdate = { at: number; title: string; body: string; endsAt: number | null }
type Native = {
  show(title: string, body: string, endsAt: number | null): void
  schedule(updates: LiveUpdate[]): void
  clear(): void
}
/** Android only; null elsewhere (and on the web), so callers fall back. */
export const MoveTimer = requireOptionalNativeModule<Native>('MoveTimer')
