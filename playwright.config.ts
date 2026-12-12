import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  // Generous: on a saturated machine real-time scene transitions (menus, fades) get slow.
  timeout: 60_000,
  // A timeout on an overloaded machine (8 GB, browser + dev server) is retried once; real failures fail twice.
  retries: process.env.CI ? 2 : 1,
  use: {
    baseURL: 'http://localhost:4173',
    ...devices['Desktop Chrome'],
    // Most assertions read Italian UI text; i18n.spec.ts switches to English explicitly.
    locale: 'it-IT',
  },
  webServer: {
    command: 'npm run build && npm run preview',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
