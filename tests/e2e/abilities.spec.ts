import { expect, test, type Page } from '@playwright/test';
import { catState, hold, openGame, teleport, waitGrounded } from './helpers';

type Scene = {
  breakables: { broken: boolean; def: { x: number; y: number } }[];
  fish: { collected: boolean; x: number; y: number }[];
};
const scene = (page: Page) =>
  page.evaluate(() => {
    const s = (window as unknown as { __gatto: { scene: Scene } }).__gatto.scene;
    return {
      breakables: s.breakables.map((b) => ({ broken: b.broken, x: b.def.x, y: b.def.y })),
      fish: s.fish.map((f) => ({ x: f.x, y: f.y })),
    };
  });

test('scratching the crate breaks it and drops a fish', async ({ page }) => {
  const errors = await openGame(page);
  // Crate at cell (6,9); stand west of it and face +x (screen down-right).
  await teleport(page, 5.3, 9.5, 1);
  await waitGrounded(page);
  await hold(page, ['d', 's'], 40);
  let s = await scene(page);
  expect(s.breakables[0]!.broken).toBe(false);
  const fishBefore = s.fish.length;

  await page.keyboard.press('j');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'test-results/scratch.png' });
  s = await scene(page);
  expect(s.breakables[0]!.broken).toBe(true);
  expect(s.fish.length).toBe(fishBefore + 1);
  expect(s.fish.at(-1)).toMatchObject({ x: 6.5, y: 9.5 });
  expect(errors).toEqual([]);
});

test('the crate blocks walking until broken', async ({ page }) => {
  await openGame(page);
  await teleport(page, 5.3, 9.5, 1);
  await waitGrounded(page);
  await hold(page, ['d', 's'], 400);
  expect((await catState(page)).x).toBeLessThan(6.15 + 0.01);
  await page.keyboard.press('j');
  await hold(page, ['d', 's'], 400);
  expect((await catState(page)).x).toBeGreaterThan(6.5);
});

test('dash covers about two tiles', async ({ page }) => {
  await openGame(page);
  await teleport(page, 1.5, 5.5, 1);
  await waitGrounded(page);
  await hold(page, ['d', 's'], 30); // face +x
  await page.waitForTimeout(300); // come to rest
  const x0 = (await catState(page)).x;
  await page.keyboard.press('k');
  await page.waitForTimeout(500);
  const dx = (await catState(page)).x - x0;
  expect(dx).toBeGreaterThan(1.8);
  expect(dx).toBeLessThan(2.8);
});
