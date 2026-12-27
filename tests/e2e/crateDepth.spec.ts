import { expect, test } from './base';
import { openGame, sim, teleport } from './helpers';

/** Draw order of the cat against the crate of level 1, in cell (6, 9). */
test('the cat behind a crate is drawn behind it, in front of it in front, in every view', async ({ page }) => {
  const errors = await openGame(page);
  const catOverCrate = async (x: number, y: number, z = 1) => {
    await teleport(page, x, y, z);
    await sim(page, 0.05);
    await page.waitForTimeout(80); // depths are set when a frame is drawn
    return page.evaluate(() => {
      const s = (window as any).__gatto.scene;
      return s.catView.sprite.depth > s.breakables.find((b: any) => b.def.x === 6 && b.def.y === 9).sprite.depth;
    });
  };
  // Touching the crate's cell, and overlapping the next cell too (a later diagonal).
  expect(await catOverCrate(6.5, 8.92)).toBe(false);
  expect(await catOverCrate(6.85, 8.92)).toBe(false);
  expect(await catOverCrate(5.92, 9.85)).toBe(false);
  // In front, and on top.
  expect(await catOverCrate(6.5, 10.08)).toBe(true);
  expect(await catOverCrate(7.08, 9.5)).toBe(true);
  expect(await catOverCrate(6.5, 9.5, 1.7)).toBe(true);
  // From the opposite side what was behind is in front.
  await page.evaluate(() => (window as any).__gatto.scene.applyTurn(2));
  expect(await catOverCrate(6.5, 8.92)).toBe(true);
  expect(await catOverCrate(6.5, 10.08)).toBe(false);
  expect(errors).toEqual([]);
});
