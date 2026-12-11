import * as Haptics from 'expo-haptics'
import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

// Android-only device features. Everything here is a no-op on the web.
const native = Platform.OS !== 'web'

if (native) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
  })
}

export function haptic(kind: 'light' | 'success' | 'heavy') {
  if (!native) return
  if (kind === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  else void Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light)
}

let permission: Promise<boolean> | null = null
const allowed = () =>
  (permission ??= Notifications.requestPermissionsAsync().then(p => p.granted).catch(() => false))

/** Schedules a local notification at `at` (epoch ms). Returns its id, or null when unavailable. */
export async function notifyAt(at: number, title: string): Promise<string | null> {
  if (!native || !(await allowed())) return null
  return Notifications.scheduleNotificationAsync({
    content: { title, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(at) },
  })
}

export function cancelNotify(id: string | null) {
  if (native && id) void Notifications.cancelScheduledNotificationAsync(id)
}
