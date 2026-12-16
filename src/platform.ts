import { MoveTimer } from 'move-timer'
import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { AppState, Platform } from 'react-native'

// Android-only device features. Everything here is a no-op on the web.
const native = Platform.OS !== 'web'
const REST_ID = 'move.rest' // one fixed id: scheduling again replaces it, and it can be cancelled after a relaunch

if (native) {
  // The coach has its own beeps on screen; notifications are for when the app is in the background.
  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const background = AppState.currentState !== 'active'
      return { shouldPlaySound: background, shouldSetBadge: false, shouldShowBanner: background, shouldShowList: background }
    },
  })
}

export function haptic(kind: 'light' | 'success' | 'heavy') {
  if (!native) return
  if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  else void Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light)
}

let permission: Promise<boolean> | null = null
/** Ask for notification permission up front (when the coach opens), not mid-rest. */
export const prepareNotifications = () =>
  native ? (permission ??= Notifications.requestPermissionsAsync().then(p => p.granted).catch(() => false)) : Promise.resolve(false)

/** Schedules the "rest over" notification for `at` (epoch ms), replacing any earlier one. */
export async function notifyRestAt(at: number) {
  if (!native || !(await prepareNotifications())) return
  await Notifications.scheduleNotificationAsync({
    identifier: REST_ID,
    content: { title: 'Rest over', body: 'Time for the next set', sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
  }).catch(() => {})
}

export function cancelRestNotification() {
  if (native) void Notifications.cancelScheduledNotificationAsync(REST_ID).catch(() => {})
}

const REMIND = 'move.remind.'
/**
 * Replaces every planned-workout and goal reminder with `list`. Run on each app open, so plans made on the web
 * or edited elsewhere still reach the phone. ponytail: only fires if the app was opened since the plan was made.
 */
export async function syncReminders(list: { id: string; at: number; title: string; body: string }[]) {
  if (!native || !(await prepareNotifications())) return
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => [])
  await Promise.all(scheduled.filter(n => n.identifier.startsWith(REMIND)).map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)))
  await Promise.all(list.map(r => Notifications.scheduleNotificationAsync({
    identifier: REMIND + r.id,
    content: { title: r.title, body: r.body, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(r.at) },
  }).catch(() => {})))
}

const INTERVAL = 'move.interval.'
/** One notification per interval change, for when the screen is off. Replaces any earlier set. */
export async function scheduleIntervalAlerts(list: { at: number; title: string }[]) {
  await cancelIntervalAlerts()
  if (!native || !(await prepareNotifications())) return
  await Promise.all(list.map((a, i) => Notifications.scheduleNotificationAsync({
    identifier: INTERVAL + i,
    content: { title: a.title, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(a.at) },
  }).catch(() => {})))
}

export async function cancelIntervalAlerts() {
  if (!native) return
  const scheduled = await Notifications.getAllScheduledNotificationsAsync().catch(() => [])
  await Promise.all(scheduled.filter(n => n.identifier.startsWith(INTERVAL)).map(n => Notifications.cancelScheduledNotificationAsync(n.identifier)))
}

const ONGOING = 'move.ongoing'
/**
 * A notification that stays in the shade while a workout runs in the background, saying what's on and when the
 * timer ends, so a minimised coach isn't silent. Replaces itself when shown again.
 */
export async function showOngoing(title: string, body: string) {
  if (!native || !(await prepareNotifications())) return
  await Notifications.scheduleNotificationAsync({
    identifier: ONGOING,
    content: { title, body, sticky: true, autoDismiss: false, sound: false, priority: Notifications.AndroidNotificationPriority.LOW },
    trigger: null,
  }).catch(() => {})
}

export function clearOngoing() {
  if (native) void Notifications.dismissNotificationAsync(ONGOING).catch(() => {})
}

/**
 * The one workout notification while the coach is in the background: what's on, a live countdown to `endsAt`, and
 * every planned change applied to that same notification (with a sound). Android uses the MoveTimer module;
 * without it (Expo Go, iOS) it falls back to the stacked scheduled notifications.
 */
export async function showLiveWorkout(title: string, body: string, endsAt: number | null, updates: { at: number; title: string; body?: string; endsAt?: number }[]) {
  if (!native || !(await prepareNotifications())) return
  if (MoveTimer) {
    MoveTimer.show(title, body, endsAt)
    MoveTimer.schedule(updates.map(u => ({ at: u.at, title: u.title, body: u.body ?? '', endsAt: u.endsAt ?? null })))
    return
  }
  await scheduleIntervalAlerts(updates.map(u => ({ at: u.at, title: u.body ? `${u.title} · ${u.body}` : u.title })))
  const end = endsAt && new Date(endsAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' })
  await showOngoing(title, end ? `${body} ends ${end}` : body)
}
export function clearLiveWorkout() {
  if (!native) return
  MoveTimer?.clear()
  void cancelIntervalAlerts()
  clearOngoing()
}
