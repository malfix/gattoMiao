import { expect, test, type Page } from '@playwright/test';
import { catState, openGame, teleport, waitGrounded } from './helpers';

const KEYS = 'gattoMiao.keyBindings';
const isActive = (page: Page, key: string) => page.waitForFunction((k) => (window as any).__game.scene.isActive(k), key);
const storedKeys = (page: Page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), KEYS);

/** Presses a key and waits a frame: Phaser drops repeats of one key within a single frame. */
async function press(page: Page, key: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(60);
  }
}

test('rebinds jump to Z from the controls screen and the game uses it', async ({ page }) => {
  const errors = await openGame(page, 'Menu', '&menu');
  await press(page, 'o');
  await isActive(page, 'Options');
  await press(page, 'ArrowDown', 4); // Su, Giù, Sinistra, Destra → Salto
  await press(page, 'Enter'); // listen for slot 1
  await press(page, 'z');
  await page.screenshot({ path: 'test-results/controls-remap.png' });
  expect((await storedKeys(page)).jump).toEqual(['KeyZ', null]);
  // The same key press must not also act on the menu (Z is not a menu key, but Space would be).
  expect(await page.evaluate(() => (window as any).__game.scene.getScene('Options').listening)).toBeNull();

  // Bindings survive a reload; Space no longer jumps, Z does.
  await openGame(page);
  await teleport(page, 2.5, 10.5, 1);
  const start = await waitGrounded(page);
  await press(page, 'Space');
  await page.waitForTimeout(100);
  expect((await catState(page)).z).toBeCloseTo(start.z, 3);
  await page.keyboard.down('z');
  await page.waitForTimeout(150);
  expect((await catState(page)).z).toBeGreaterThan(start.z + 0.3);
  await page.keyboard.up('z');
  expect(errors).toEqual([]);
});

test('binding Space to scratch swaps it with J; Delete clears a secondary key', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await press(page, 'o');
  await isActive(page, 'Options');
  await press(page, 'ArrowDown', 6); // → Graffio
  await press(page, 'Enter');
  await press(page, 'Space');
  let k = await storedKeys(page);
  expect(k.scratch).toEqual(['Space', null]);
  expect(k.jump).toEqual(['KeyJ', null]);
  // Space as the bound key must not have re-opened listening through the menu "confirm".
  expect(await page.evaluate(() => (window as any).__game.scene.getScene('Options').listening)).toBeNull();

  await page.waitForTimeout(250); // menu navigation pauses briefly after a rebind
  await press(page, 'ArrowUp', 6); // → Su
  await press(page, 'ArrowRight'); // slot 2 (↑)
  await press(page, 'Delete');
  k = await storedKeys(page);
  expect(k.up).toEqual(['KeyW', null]);
});

test('pause menu: restart the level, then quit to the main menu', async ({ page }) => {
  const errors = await openGame(page);
  await waitGrounded(page);
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => (window as any).__gatto.scene.elapsed as number);
  expect(before).toBeGreaterThan(0.3);

  await press(page, 'Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isPaused('Game'));
  await page.screenshot({ path: 'test-results/pause-menu.png' });
  await press(page, 'ArrowDown'); // → Ricomincia livello
  await press(page, 'Enter');
  await page.waitForFunction(() => !(window as any).__game.scene.isPaused('Game'));
  const after = await page.evaluate(() => (window as any).__gatto.scene.elapsed as number);
  expect(after).toBeLessThan(before);

  await press(page, 'Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isPaused('Game'));
  await press(page, 'ArrowDown', 2); // → Esci al menu principale
  await press(page, 'Enter');
  await isActive(page, 'Menu');
  expect(await page.evaluate(() => (window as any).__game.scene.isActive('Game'))).toBe(false);
  expect(await page.evaluate(() => (window as any).__game.scene.isActive('Hud'))).toBe(false);
  expect(errors).toEqual([]);
});
