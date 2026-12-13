import { expect, test } from '@playwright/test';
import { openGame, sim, teleport, waitGrounded } from './helpers';

type W = { __game: any; __gatto: any };

test('the daily challenge screen (D) lists two weeks of challenges and plays today’s', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('d');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Daily'));
  expect(await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Daily').days.length)).toBe(14);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Game'));
  const key = await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Game').levelKey as string);
  expect(key).toMatch(/^daily:\d{4}-\d{2}-\d{2}$/);
});

test('a paw print is saved as soon as it is picked up and counts in the album', async ({ page }) => {
  await openGame(page, 'Game', '&level=level3');
  await waitGrounded(page);
  const p = await page.evaluate(() => {
    const pr = (window as unknown as W).__gatto.scene.prints[0];
    return { x: (pr.hitbox.minX + pr.hitbox.maxX) / 2, y: (pr.hitbox.minY + pr.hitbox.maxY) / 2, z: pr.hitbox.minZ, i: pr.index };
  });
  await teleport(page, p.x, p.y, p.z);
  await sim(page, 0.2);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.prints')!));
  expect(saved.level3).toEqual([p.i]);

  await page.goto('/?debug=1&menu');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  await page.keyboard.press('b');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Album'));
  expect(await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Album').pages.length)).toBe(13);
});
