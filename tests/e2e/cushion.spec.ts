import { expect, test } from '@playwright/test';
import { catState, openGame, sim, simUntil, teleport, waitGrounded } from './helpers';

test('held bounce on a cushion + double jump reaches the wardrobe top (+4)', async ({ page }) => {
  const errors = await openGame(page, 'Game', '&level=level4');
  await waitGrounded(page);
  // Just above the floor cushion at (2, 5); the wardrobe (h5) is rows y ≤ 3.
  await page.keyboard.down('Space');
  await teleport(page, 2.5, 5.5, 1.3);
  await simUntil(page, (c) => c.vz > 12);
  await page.screenshot({ path: 'test-results/cushion-bounce.png' });
  // Screen up-right (W + D) is world -y: towards the wardrobe.
  await page.keyboard.down('w');
  await page.keyboard.down('d');
  await simUntil(page, (c) => c.vz < 1);
  await page.keyboard.up('Space');
  await page.keyboard.press('Space'); // double jump at the apex
  await simUntil(page, (c) => c.y < 2.6);
  await page.keyboard.up('w');
  await page.keyboard.up('d');
  const s = await waitGrounded(page);
  expect(s.z).toBeCloseTo(5);
  expect(s.y).toBeLessThan(4);
  expect(errors).toEqual([]);
});

test('a plain bounce (jump not held) does not reach the wardrobe', async ({ page }) => {
  await openGame(page, 'Game', '&level=level4');
  await waitGrounded(page);
  await teleport(page, 2.5, 5.5, 1.3);
  await simUntil(page, (c) => c.vz > 8);
  let peak = 0;
  for (let c = await catState(page); c.vz >= 0; c = await catState(page)) {
    peak = Math.max(peak, c.z);
    await sim(page, 1 / 60);
  }
  expect(peak).toBeGreaterThan(2.5);
  expect(peak).toBeLessThan(4.5);
  expect((await catState(page)).z).toBeLessThan(5);
});
