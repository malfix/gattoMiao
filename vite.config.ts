import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import { serviceWorker } from './tools/serviceWorker.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  // Relative asset URLs: the build works at any path (GitHub Pages serves it under /gattoMiao/).
  base: './',
  server: { port: 5173 },
  preview: { port: 4173 },
  // Phaser alone is ~1.2 MB minified; the default 500 kB warning is noise here.
  build: {
    chunkSizeWarningLimit: 2000,
    // Phaser in a chunk of its own: game updates (a new hash for our code) leave it cached.
    rolldownOptions: { output: { advancedChunks: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } } },
  },
  // Offline play / install as an app: sw.js precaching the whole build.
  plugins: [serviceWorker()],
  // Shown in the menu, compared with the last version seen for the "What's new" badge.
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
