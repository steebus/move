package expo.modules.movetimer

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat

data class Update(val at: Long, val title: String, val body: String, val endsAt: Long?)

/**
 * One notification for the whole workout. It always has the same id, so every change replaces it rather than
 * stacking. While a timer runs it counts down with the system chronometer (no app code needs to run to tick it).
 * Planned changes are exact alarms; each one re-posts the notification on the cue channel so it sounds.
 */
object LiveNotification {
  private const val ID = 4207
  private const val QUIET = "move.workout"
  private const val CUE = "move.workout.cue"
  private const val PREFS = "move.timer"
  private const val COUNT = "scheduled"

  fun post(ctx: Context, title: String, body: String, endsAt: Long?, cue: Boolean) {
    channels(ctx)
    val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.apply { addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP) }
    val tap = open?.let { PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT) }
    val b = NotificationCompat.Builder(ctx, if (cue) CUE else QUIET)
      .setSmallIcon(icon(ctx))
      .setContentTitle(title)
      .setContentText(body)
      .setOngoing(true)
      .setOnlyAlertOnce(!cue)
      .setSilent(!cue)
      .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
      .setPriority(if (cue) NotificationCompat.PRIORITY_HIGH else NotificationCompat.PRIORITY_LOW)
      .setContentIntent(tap)
      // Android 16 shows a promoted ongoing notification as a Live Update (status bar chip, lock screen, top of
      // the shade). Older versions ignore the extra.
      .addExtras(Bundle().apply { putBoolean("android.requestPromotedOngoing", true) })
    if (endsAt != null && endsAt > System.currentTimeMillis()) {
      b.setWhen(endsAt).setShowWhen(true).setUsesChronometer(true).setChronometerCountDown(true)
    } else {
      b.setShowWhen(false)
    }
    try {
      NotificationManagerCompat.from(ctx).notify(ID, b.build())
    } catch (_: SecurityException) {
      // Notifications not allowed: the coach still runs, just silently in the background.
    }
  }

  fun schedule(ctx: Context, updates: List<Update>) {
    cancelAlarms(ctx)
    val alarms = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val exact = Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarms.canScheduleExactAlarms()
    updates.forEachIndexed { i, u ->
      val intent = Intent(ctx, TimerReceiver::class.java)
        .putExtra("title", u.title).putExtra("body", u.body).putExtra("endsAt", u.endsAt ?: 0L)
      val pending = PendingIntent.getBroadcast(ctx, i, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
      if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, u.at, pending)
      else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, u.at, pending)
    }
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putInt(COUNT, updates.size).apply()
  }

  fun clear(ctx: Context) {
    cancelAlarms(ctx)
    NotificationManagerCompat.from(ctx).cancel(ID)
  }

  private fun cancelAlarms(ctx: Context) {
    val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val alarms = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    for (i in 0 until prefs.getInt(COUNT, 0)) {
      val intent = Intent(ctx, TimerReceiver::class.java)
      PendingIntent.getBroadcast(ctx, i, intent, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_NO_CREATE)?.let {
        alarms.cancel(it)
        it.cancel()
      }
    }
    prefs.edit().putInt(COUNT, 0).apply()
  }

  private fun channels(ctx: Context) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val nm = ctx.getSystemService(NotificationManager::class.java)
    if (nm.getNotificationChannel(QUIET) == null) {
      nm.createNotificationChannel(NotificationChannel(QUIET, "Workout", NotificationManager.IMPORTANCE_LOW).apply {
        description = "What's on and the time left, while a workout runs"
        setShowBadge(false)
      })
    }
    if (nm.getNotificationChannel(CUE) == null) {
      nm.createNotificationChannel(NotificationChannel(CUE, "Workout cues", NotificationManager.IMPORTANCE_HIGH).apply {
        description = "Sounds when a rest or interval changes"
        enableVibration(true)
        setShowBadge(false)
      })
    }
  }

  /** The same small icon expo-notifications uses, else the app's. */
  private fun icon(ctx: Context): Int {
    val meta = try {
      ctx.packageManager.getApplicationInfo(ctx.packageName, PackageManager.GET_META_DATA).metaData
    } catch (_: Exception) { null }
    val id = meta?.getInt("expo.modules.notifications.default_notification_icon", 0) ?: 0
    return if (id != 0) id else ctx.applicationInfo.icon
  }
}

class TimerReceiver : BroadcastReceiver() {
  override fun onReceive(ctx: Context, intent: Intent) {
    val endsAt = intent.getLongExtra("endsAt", 0L)
    LiveNotification.post(ctx, intent.getStringExtra("title") ?: "Workout", intent.getStringExtra("body") ?: "", endsAt.takeIf { it > 0 }, cue = true)
  }
}
