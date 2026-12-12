import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    testTimeout: 15000,
    exclude: [...configDefaults.exclude, 'e2e/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: ['src/**/*.{js,jsx}', 'server/**/*.js'],
      exclude: ['src/main.jsx', 'server/index.js', '**/*.test.{js,jsx}'],
      thresholds: {
        statements: 35,
        branches: 22,
        functions: 41,
        lines: 35,
      },
    },
  },
})
