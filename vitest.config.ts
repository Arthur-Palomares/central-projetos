import { defineConfig } from 'vitest/config'

// Testes do núcleo e do script. O app (app/) tem o próprio vitest.
export default defineConfig({
  test: { include: ['nucleo/**/*.test.ts', 'scripts/**/*.test.ts'] },
})
