import { test as base, type BrowserContext, type Page } from '@playwright/test';

export * from '@playwright/test';

/**
 * Hides real controllers from the game under test. Chromium, headless too, sees the gamepads
 * plugged into the machine: a controller in use while the tests run (someone playing, a drifting
 * stick) sends input that moves the menu to other scenes and makes unrelated tests time out.
 * Tests that need a pad install a fake one behind navigator.getGamepads() themselves: this only
 * replaces the native function, so a fake installed before or after it wins either way.
 */
export async function hideRealGamepads(target: Page | BrowserContext): Promise<void> {
  await target.addInitScript(() => {
    const current = navigator.getGamepads;
    if (typeof current === 'function' && !/\[native code\]/.test(Function.prototype.toString.call(current))) return; // a fake pad
    Object.defineProperty(navigator, 'getGamepads', { value: () => [], configurable: true });
  });
}

/** Playwright's `test`, with real gamepads hidden from every test page. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await hideRealGamepads(page);
    await use(page);
  },
});
