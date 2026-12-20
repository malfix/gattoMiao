import { expect, hideRealGamepads, test } from './base';
import { lives, openGame, sim, teleport, waitGrounded, press } from './helpers';

type W = { __game: any; __gatto: any };

test('settings change volumes and options, and assist mode keeps the lives', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('i');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Settings'));
  await page.keyboard.press('ArrowLeft'); // music 10 → 9
  await page.waitForTimeout(60);
  await press(page, 'ArrowDown');
  await page.keyboard.press('ArrowDown'); // assist
  await page.waitForTimeout(60);
  await press(page, 'Enter');
  const saved = await page.evaluate(() => ({ music: localStorage.getItem('gattoMiao.musicVolume'), assist: localStorage.getItem('gattoMiao.assist') }));
  expect(saved).toEqual({ music: '9', assist: '1' });
  await page.screenshot({ path: 'test-results/settings.png' });

  await page.goto('/?debug=1&clock=manual');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Game'));
  await waitGrounded(page);
  // Into the water: back to the start, no life lost.
  await teleport(page, 10.5, 5.5, 3);
  await sim(page, 5); // falls in, struggles, sinks
  expect(await lives(page)).toBe(7);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.hits)).toBeGreaterThan(0);
});

test('a save exported here and imported in a fresh browser brings the game along', async ({ page, browser }) => {
  await page.goto('/?debug=1&menu');
  await page.evaluate(() => {
    localStorage.setItem('gattoMiao.progress', JSON.stringify({ levels: { level1: { bestFish: 4, bestTime: 30, noHit: true, bell: true } } }));
    localStorage.setItem('gattoMiao.catName', 'Briciola');
  });
  await page.reload();
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  await page.keyboard.press('i');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Settings'));
  let code = '';
  page.once('dialog', async (d) => {
    code = d.defaultValue();
    await d.dismiss();
  });
  await press(page, 'ArrowDown', 11); // → Export save
  await page.keyboard.press('Enter');
  await expect.poll(() => code).toMatch(/^gmsave1\./);

  const other = await browser.newPage();
  await hideRealGamepads(other);
  await other.goto('/?debug=1&menu');
  await other.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  await other.keyboard.press('i');
  await other.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Settings'));
  other.on('dialog', (d) => (d.type() === 'prompt' ? d.accept(code) : d.accept()));
  await press(other, 'ArrowDown', 12); // → Import save
  await Promise.all([other.waitForEvent('load'), other.keyboard.press('Enter')]); // the import reloads the page
  await other.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  expect(await other.evaluate(() => localStorage.getItem('gattoMiao.catName'))).toBe('Briciola');
  expect(await other.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.progress')!).levels.level1.bell)).toBe(true);
  await other.close();
});
