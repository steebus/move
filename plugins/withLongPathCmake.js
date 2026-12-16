// Windows: CMake 3.22's ninja (1.10) can't stat object paths over 260 characters, and react-native-gesture-handler's
// codegen objects go past that under this folder. Native modules build with CMake 4.1.2 (ninja 1.12, long-path aware).
// ponytail: pins one installed CMake version; bump it here if the SDK's CMake changes.
const { withProjectBuildGradle } = require('expo/config-plugins')

const BLOCK = `
subprojects {
  afterEvaluate { p ->
    if (p.hasProperty('android') && p.android.externalNativeBuild.cmake.path != null) {
      p.android.externalNativeBuild.cmake.version = '4.1.2'
    }
  }
}
`
module.exports = config => withProjectBuildGradle(config, c => {
  if (!c.modResults.contents.includes("cmake.version = '4.1.2'")) c.modResults.contents += BLOCK
  return c
})
