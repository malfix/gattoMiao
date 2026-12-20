import { expect, test } from '@playwright/test';
import { openGame, press, sim, teleport, waitGrounded } from './helpers';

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
  expect(await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Album').pages.length)).toBe(18);
});

test('paw prints open the secret levels in the album; finishing one returns to the album', async ({ page }) => {
  await page.addInitScript(() => {
    // 15 prints: the first secret level opens, the second (40) not yet.
    const prints: Record<string, number[]> = {};
    for (let i = 1; i <= 5; i++) prints['level' + i] = [0, 1, 2];
    localStorage.setItem('gattoMiao.prints', JSON.stringify(prints));
  });
  await page.goto('/?debug=1&menu');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  await page.keyboard.press('b');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Album'));
  const album = () => page.evaluate(() => {
    const a = (window as unknown as W).__game.scene.getScene('Album');
    return { cursor: a.cursor as number, level: a.pages[a.cursor].level as string | undefined };
  });
  // Cards: 12 breeds, then the secret levels.
  await press(page, 'ArrowRight', 13);
  expect(await album()).toEqual({ cursor: 13, level: 'secret2' });
  await press(page, 'Enter'); // locked: back to the menu
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Menu'));

  await page.keyboard.press('b');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Album'));
  // The album remembers the card chosen last time: go back to the first secret card.
  await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Album').select(12));
  expect(await album()).toEqual({ cursor: 12, level: 'secret1' });
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => (window as unknown as W).__gatto?.scene.levelKey === 'secret1');
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.prints.length)).toBe(0);
  await page.evaluate(() => (window as unknown as W).__gatto.scene.completeLevel());
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Album'), null, { timeout: 15000 });
});
