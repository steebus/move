// Windows: CMake 3.22's ninja (1.10) can't stat object paths over 260 characters, and react-native-gesture-handler's
// codegen objects go past that under this folder. Native code builds with CMake 4.1.2 (ninja 1.12, long-path aware).
// ponytail: pins one installed CMake version; bump it here if the SDK's CMake changes.
const { withAppBuildGradle, withProjectBuildGradle } = require('expo/config-plugins')

const MARK = "version '4.1.2'"
const LIBS = `
subprojects { p ->
  p.plugins.withId('com.android.library') { p.android.externalNativeBuild.cmake.${MARK.replace(' ', ' = ')} }
}
`
module.exports = config => {
  config = withProjectBuildGradle(config, c => {
    if (!c.modResults.contents.includes(MARK.replace(' ', ' = '))) c.modResults.contents += LIBS
    return c
  })
  return withAppBuildGradle(config, c => {
    if (!c.modResults.contents.includes(MARK)) {
      c.modResults.contents = c.modResults.contents.replace(/\nandroid \{\n/, `\nandroid {\n    externalNativeBuild { cmake { ${MARK} } }\n`)
    }
    return c
  })
}
