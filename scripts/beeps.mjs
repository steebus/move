// Generates the coach's beeps as plain sine-tone WAVs, so no third-party audio is needed.
// Run: node scripts/beeps.mjs
import { writeFileSync } from 'node:fs'

const RATE = 22050
function wav(tones) {
  const samples = []
  for (const [freq, ms] of tones) {
    const n = Math.round((RATE * ms) / 1000)
    for (let i = 0; i < n; i++) {
      const env = Math.min(1, i / 200, (n - i) / 400) // soft attack and release, no clicks
      samples.push(freq ? Math.sin((2 * Math.PI * freq * i) / RATE) * env * 0.6 : 0)
    }
  }
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((s, i) => data.writeInt16LE(Math.round(s * 32767), i * 2))
  const h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12)
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(RATE, 24)
  h.writeUInt32LE(RATE * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36)
  h.writeUInt32LE(data.length, 40)
  return Buffer.concat([h, data])
}

writeFileSync('assets/sounds/tick.wav', wav([[880, 90]]))
writeFileSync('assets/sounds/go.wav', wav([[660, 110], [0, 40], [990, 220]]))
writeFileSync('assets/sounds/rest.wav', wav([[990, 140], [0, 60], [990, 140], [0, 60], [1320, 260]]))
