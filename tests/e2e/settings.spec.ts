import { expect, test } from '@playwright/test';
import { lives, openGame, sim, teleport, waitGrounded } from './helpers';

type W = { __game: any; __gatto: any };

test('settings change volumes and options, and assist mode keeps the lives', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('i');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Settings'));
  await page.keyboard.press('ArrowLeft'); // music 10 → 9
  await page.waitForTimeout(60);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(60);
  await page.keyboard.press('ArrowDown'); // assist
  await page.waitForTimeout(60);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(60);
  const saved = await page.evaluate(() => ({ music: localStorage.getItem('gattoMiao.musicVolume'), assist: localStorage.getItem('gattoMiao.assist') }));
  expect(saved).toEqual({ music: '9', assist: '1' });
  await page.screenshot({ path: 'test-results/settings.png' });

  await page.goto('/?debug=1&clock=manual');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Game'));
  await waitGrounded(page);
  // Into the water: back to the start, no life lost.
  await teleport(page, 10.5, 5.5, 3);
  await sim(page, 2);
  expect(await lives(page)).toBe(7);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.hits)).toBeGreaterThan(0);
});
