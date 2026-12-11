import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    server: { deps: { inline: ['convex-test'] } },
    projects: [
      { extends: true, test: { name: 'lib', include: ['src/**/*.test.ts'], environment: 'node' } },
      { extends: true, test: { name: 'convex', include: ['convex/**/*.test.ts'], environment: 'edge-runtime' } },
    ],
  },
})
