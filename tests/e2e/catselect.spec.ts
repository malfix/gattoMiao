import { expect, test, type Page } from '@playwright/test';
import { openGame } from './helpers';

const BREED_KEY = 'gattoMiao.breed';
const isActive = (page: Page, key: string) => page.waitForFunction((k) => (window as any).__game.scene.isActive(k), key);

/** Presses a key and waits a frame: Phaser drops repeats of one key within a single frame. */
async function press(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await page.waitForTimeout(60);
}

test('choosing a breed saves it and the game draws that cat', async ({ page }) => {
  const errors = await openGame(page, 'Menu', '&menu');
  await press(page, 'g');
  await isActive(page, 'CatSelect');
  await press(page, 'ArrowDown'); // rosso → nero
  await press(page, 'ArrowDown'); // → siamese
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'test-results/cat-select.png' });
  await press(page, 'Enter');
  await isActive(page, 'Menu');
  expect(await page.evaluate((k) => localStorage.getItem(k), BREED_KEY)).toBe('siamese');

  await press(page, 'Enter'); // Nuova partita
  await isActive(page, 'Game');
  await page.waitForTimeout(300);
  const tex = await page.evaluate(() => (window as any).__gatto.scene.catView.sprite.texture.key as string);
  expect(tex).toMatch(/^cat-siamese-/);
  expect(errors).toEqual([]);
});

test('Esc leaves the breed unchanged; unknown saved breeds fall back to the default', async ({ page }) => {
  await page.addInitScript((k) => localStorage.setItem(k, 'unicorno'), BREED_KEY);
  await openGame(page, 'Menu', '&menu');
  await press(page, 'g');
  await isActive(page, 'CatSelect');
  expect(await page.evaluate(() => (window as any).__game.scene.getScene('CatSelect').cursor)).toBe(0);
  await press(page, 'ArrowDown');
  await press(page, 'Escape');
  await isActive(page, 'Menu');
  expect(await page.evaluate((k) => localStorage.getItem(k), BREED_KEY)).toBe('unicorno');
});

test('an accessory can be picked (the collar is free) and is worn in game', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('g');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('CatSelect'));
  await page.keyboard.press('ArrowRight'); // → collare
  await page.waitForTimeout(80);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Menu'));
  expect(await page.evaluate(() => localStorage.getItem('gattoMiao.accessory'))).toBe('collare');
  await page.goto('/?debug=1&clock=manual');
  await page.waitForFunction(() => (window as any).__game?.scene.isActive('Game'));
  const key = await page.evaluate(() => (window as any).__gatto.scene.catView.sprite.texture.key as string);
  expect(key).toContain('~collare');
});
