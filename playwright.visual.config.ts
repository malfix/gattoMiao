import { defineConfig, devices } from '@playwright/test';
import base from './playwright.config';

/**
 * Visual regression tests: screenshots of still ("frozen") levels compared with the reference images
 * in tests/visual/*-snapshots. Run locally (`npm run test:visual`, or `-- --update-snapshots` after an
 * intended change of the art): the references are rendered on macOS, so CI (Linux) does not run them.
 */
export default defineConfig({
  ...base,
  testDir: 'tests/visual',
  retries: 0,
  workers: 1,
  use: { ...base.use, ...devices['Desktop Chrome'], viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 },
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' } },
});
