import { expect, test } from '@playwright/test';
import { openGame, press } from './helpers';

type W = { __game: any; __gatto: any };
const map = (page: any) => page.evaluate(() => (window as unknown as W).__game.scene.getScene('Map'));

test('the map opens on the first unfinished level; variants unlock with stars after the level', async ({ page }) => {
  await page.addInitScript(() => {
    const lv: Record<string, unknown> = {};
    for (let i = 1; i <= 3; i++) lv['level' + i] = { bestFish: 99, bestTime: 1, noHit: true };
    localStorage.setItem('gattoMiao.progress', JSON.stringify({ levels: lv })); // 9 stars
  });
  await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('p');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Map'));
  expect((await map(page)).cursor).toBe(3);

  // Level 4 not finished: its variants are closed.
  await press(page, 'ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => (window as unknown as W).__game.scene.isActive('Game'))).toBe(false);

  // Level 3, night (6 stars): plays under its own key.
  await press(page, 'ArrowLeft');
  await press(page, 'ArrowDown');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Game'));
  await page.waitForFunction(() => (window as unknown as W).__gatto?.scene.levelKey === 'level3@notte');
});

test('the mirror and clock variants', async ({ page }) => {
  await openGame(page, 'Game', '&level=level1@cronometro');
  const limit = await page.evaluate(() => (window as unknown as W).__gatto.scene.timeLimit);
  expect(limit).toBe(35); // level 1 par
  await page.evaluate(() => (window as unknown as W).__gatto.advance(36));
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.mode)).toBe('dead');

  await openGame(page, 'Game', '&level=level1@specchio');
  const spawn = await page.evaluate(() => (window as unknown as W).__gatto.scene.level.spawn);
  expect(spawn).toEqual({ x: 22, y: 10 }); // level 1 is 24 wide, spawn x 1 → 22

  await openGame(page, 'Game', '&level=level2@difficile');
  const hard = await page.evaluate(() => {
    const s = (window as unknown as W).__gatto.scene;
    return { checkpoints: s.checkpoints.length, speed: s.level.enemies[0].speed };
  });
  expect(hard.checkpoints).toBe(0);
  expect(hard.speed).toBeGreaterThan(1.5);
});
