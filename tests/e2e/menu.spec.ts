import { expect, test } from '@playwright/test';
import { openGame, press } from './helpers';

type W = { __game: any; __gatto: any };
const menu = (page: any) => page.evaluate(() => (window as unknown as W).__game.scene.getScene('Menu'));

test('with progress, the main button continues at the first unfinished level', async ({ page }) => {
  await page.addInitScript(() => {
    const lv: Record<string, unknown> = {};
    for (let i = 1; i <= 4; i++) lv['level' + i] = { bestFish: 9, bestTime: 30, noHit: false };
    localStorage.setItem('gattoMiao.progress', JSON.stringify({ levels: lv }));
  });
  await openGame(page, 'Menu', '&menu');
  expect((await menu(page)).items[0].label).toBe('Continua');
  await press(page, 'Enter');
  await page.waitForFunction(() => (window as unknown as W).__gatto?.scene.levelKey === 'level5');
});

test('arrows move through the cards; More… holds the rest, and New game asks to confirm', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gattoMiao.progress', JSON.stringify({ levels: { level1: { bestFish: 1, bestTime: 9, noHit: false } } })));
  await openGame(page, 'Menu', '&menu');
  await press(page, 'ArrowDown'); // → Map
  await press(page, 'ArrowRight'); // → Daily challenge
  await press(page, 'Enter');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Daily'));
  await press(page, 'Escape');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Menu'));

  await press(page, 'x'); // More…
  await press(page, 'Enter'); // New game: asks first
  expect(await page.evaluate(() => (window as unknown as W).__game.scene.isActive('Game'))).toBe(false);
  await press(page, 'Enter'); // confirmed
  await page.waitForFunction(() => (window as unknown as W).__gatto?.scene.levelKey === 'level1');
});
