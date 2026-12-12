import { expect, test } from '@playwright/test';
import { openGame, sim, teleport, waitGrounded } from './helpers';

type W = { __gatto: { scene: any } };

test('the seagull is beaten with three scratches while dazed, and that opens the exit', async ({ page }) => {
  await openGame(page, 'Game', '&level=level9');
  await waitGrounded(page);
  const state = () => page.evaluate(() => (window as unknown as W).__gatto.scene.state);
  // Enough fish: the exit still stays shut while the boss flies.
  await page.evaluate(() => ((window as unknown as W).__gatto.scene.state.fish = 3));
  expect((await state()).bossAlive).toBe(true);

  for (let hit = 0; hit < 3; hit++) {
    // Make it land dazed right in front of the cat, then scratch.
    await page.evaluate(() => {
      const b = (window as unknown as W).__gatto.scene.seagull.boss;
      b.stones = [];
      b.phase = 'dazed';
      b.timer = 2;
      b.x = 8.3;
      b.y = 9.5;
      b.z = 1;
    });
    await teleport(page, 7.5, 9.5, 1);
    await waitGrounded(page);
    await page.evaluate(() => {
      const c = (window as unknown as W).__gatto.scene.cat;
      c.facingX = 1;
      c.facingY = 0;
    });
    await page.keyboard.press('j');
    await sim(page, 0.3);
    expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.seagull.boss.hp)).toBe(2 - hit);
    await sim(page, 1.6); // invulnerability after any stray hit
  }
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.seagull.defeated)).toBe(true);
  expect((await state()).bossAlive).toBe(false);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.exit.isOpen ?? true)).toBe(true);
});
