// Asks Android for the display's highest refresh rate (120 Hz on the Honor Magic V5). Without this, many phones
// hold apps at 60 Hz. Patches MainActivity.onCreate during `expo prebuild`.
const { withMainActivity } = require('expo/config-plugins')

const MARKER = '// move: high refresh rate'
const CODE = `
    ${MARKER}
    val display = if (android.os.Build.VERSION.SDK_INT >= 30) display else @Suppress("DEPRECATION") windowManager.defaultDisplay
    display?.supportedModes?.maxByOrNull { it.refreshRate }?.let { mode ->
      window.attributes = window.attributes.apply { preferredDisplayModeId = mode.modeId }
    }`

module.exports = function withHighRefreshRate(config) {
  return withMainActivity(config, cfg => {
    const src = cfg.modResults.contents
    if (cfg.modResults.language !== 'kt' || src.includes(MARKER)) return cfg
    cfg.modResults.contents = src.replace(/super\.onCreate\([^)]*\)/, m => `${m}${CODE}`)
    return cfg
  })
}
