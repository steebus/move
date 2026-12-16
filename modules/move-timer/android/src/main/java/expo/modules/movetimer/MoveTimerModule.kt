package expo.modules.movetimer

import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class MoveTimerModule : Module() {
  private val context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("MoveTimer")

    /** Shows (or quietly updates) the one workout notification; with endsAt, it counts down to it. */
    Function("show") { title: String, body: String, endsAt: Double? ->
      LiveNotification.post(context, title, body, endsAt?.toLong(), cue = false)
    }

    /** Replaces the planned updates: at each `at`, the notification changes in place and alerts. */
    Function("schedule") { updates: List<Map<String, Any?>> ->
      LiveNotification.schedule(context, updates.map {
        Update(
          at = (it["at"] as Number).toLong(),
          title = it["title"] as String,
          body = (it["body"] as String?) ?: "",
          endsAt = (it["endsAt"] as Number?)?.toLong(),
        )
      })
    }

    Function("clear") { LiveNotification.clear(context) }
  }
}
