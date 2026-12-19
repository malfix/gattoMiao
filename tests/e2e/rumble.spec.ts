import { expect, test, type Page } from '@playwright/test';

type Effect = { type: string; params: { duration: number; strongMagnitude: number; weakMagnitude: number } };
type W = { __fakePad: { buttons: { pressed: boolean; touched: boolean; value: number }[]; timestamp: number }; __rumbles: Effect[]; __game?: { scene: { isActive(k: string): boolean } }; __gatto?: { cat(): { grounded: boolean } } };

/** A fake standard pad behind navigator.getGamepads() whose vibrationActuator records every effect. */
async function installRumblePad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as W;
    w.__rumbles = [];
    const pad = {
      id: 'Fake Xbox Controller (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: performance.now(),
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
      vibrationActuator: {
        playEffect: (type: string, params: Effect['params']) => {
          w.__rumbles.push({ type, params });
          return Promise.resolve('complete');
        },
      },
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
    w.__fakePad = pad;
  });
}

async function pressA(page: Page): Promise<void> {
  for (const down of [true, false]) {
    await page.evaluate((d) => {
      const pad = (window as unknown as W).__fakePad;
      pad.buttons[0] = { pressed: d, touched: d, value: d ? 1 : 0 };
      pad.timestamp = performance.now();
    }, down);
    await page.waitForTimeout(90);
  }
}

async function startLevel(page: Page): Promise<void> {
  await page.goto('/?debug=1&level=level1');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Game') === true);
  await page.waitForFunction(() => (window as unknown as W).__gatto?.cat().grounded === true);
}

test('a double jump with the gamepad rumbles that pad', async ({ page }) => {
  await installRumblePad(page);
  await startLevel(page);
  await pressA(page);
  await pressA(page);
  await page.waitForFunction(() => (window as unknown as W).__rumbles.length > 0);
  const [first] = await page.evaluate(() => (window as unknown as W).__rumbles);
  expect(first!.type).toBe('dual-rumble');
  expect(first!.params.weakMagnitude).toBeGreaterThan(0);
  expect(first!.params.duration).toBeGreaterThan(0);
});

test('vibration at 0 keeps the pad still', async ({ page }) => {
  await installRumblePad(page);
  await page.addInitScript(() => localStorage.setItem('gattoMiao.vibrationLevel', '0'));
  await startLevel(page);
  await pressA(page);
  await pressA(page);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as W).__rumbles.length)).toBe(0);
});
