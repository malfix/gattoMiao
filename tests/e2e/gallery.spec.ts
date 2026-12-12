import { expect, test } from '@playwright/test';

type W = { __game: any; __gatto?: any };

test('a level shared from the editor opens from its link, lands in the gallery and can be replayed', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?editor');
  await page.evaluate(() => localStorage.removeItem('gattoMiao.gallery'));
  await page.locator('#ed button', { hasText: 'Condividi link' }).click();
  const link = await page.locator('#ed .help input').inputValue();
  expect(link).toMatch(/#lvl=g1\./);

  // Opening the link plays the level right away (debug flag for the test hooks).
  const url = new URL(link);
  await page.goto(`/?debug=1${url.hash}`);
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Game'));
  const key = await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Game').levelKey as string);
  expect(key).toMatch(/^gallery:/);
  expect(await page.evaluate(() => location.hash)).toBe(''); // no re-import on reload

  // The gallery lists it.
  await page.goto('/?debug=1&menu');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  await page.keyboard.press('c');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Gallery'));
  const rows = await page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.gallery')!).map((e: any) => e.name));
  expect(rows).toEqual(['Nuovo livello']);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Game'));
  expect(errors).toEqual([]);
});
