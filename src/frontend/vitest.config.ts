import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/nodeGlobals.ts', './src/test/setup.ts'],
    css: false,
    env: { VITE_API_URL: 'http://localhost:8080', VITE_USE_MOCK: 'false' },
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
