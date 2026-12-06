import { defineConfig } from 'vitest/config';

export default defineConfig({
  server: { port: 5173 },
  preview: { port: 4173 },
  // Phaser alone is ~1.2 MB minified; the default 500 kB warning is noise here.
  build: { chunkSizeWarningLimit: 2000 },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
