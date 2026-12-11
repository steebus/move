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
