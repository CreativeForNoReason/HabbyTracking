import { defineConfig } from 'vitest/config'

// Rules are calendar-based, so tests run in a fixed time zone (one with daylight saving).
process.env.TZ = 'Europe/Vilnius'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts', 'src/**/*.test.tsx'],
    environment: 'node',
  },
})
