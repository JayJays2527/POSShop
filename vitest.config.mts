import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('.', import.meta.url)) },
  },
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    // integration test แตะ DB จริง — รันทีละไฟล์กันชนกันเอง
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
})
