import { expect, test } from '@playwright/test';
import { catState, hold, openGame, teleport, waitGrounded } from './helpers';

test('cat spawns grounded on level 1', async ({ page }) => {
  const errors = await openGame(page);
  const s = await waitGrounded(page);
  expect(s.z).toBeCloseTo(1);
  expect(errors).toEqual([]);
});

test('cat jumps onto the chair (height 2) with real keyboard input', async ({ page }) => {
  const errors = await openGame(page);
  await waitGrounded(page);
  // Next to the chair at cells (3..4, 7..8); world +x is screen down-right (D + S).
  await teleport(page, 2.4, 7.5, 1);
  await waitGrounded(page);
  await page.keyboard.down('d');
  await page.keyboard.down('s');
  await page.waitForTimeout(60);
  await page.keyboard.down('Space');
  // Keep moving until the cat is standing on the chair top (frame-rate independent).
  await page.waitForFunction(() => {
    const c = (window as any).__gatto.cat();
    return c.grounded && c.z > 1.9;
  });
  await page.keyboard.up('d');
  await page.keyboard.up('s');
  await page.keyboard.up('Space');
  const s = await waitGrounded(page);
  expect(s.z).toBeCloseTo(2);
  expect(s.x).toBeGreaterThan(3);
  await page.screenshot({ path: 'test-results/cat-on-chair.png' });
  expect(errors).toEqual([]);
});

test('cat blocked by the chair without jumping', async ({ page }) => {
  await openGame(page);
  await teleport(page, 2.4, 7.5, 1);
  await waitGrounded(page);
  await hold(page, ['d', 's'], 500);
  const s = await catState(page);
  expect(s.z).toBeCloseTo(1);
  expect(s.x).toBeLessThan(3);
});

test('falling into the void respawns at the start', async ({ page }) => {
  await openGame(page);
  // Above the void column x=9..10.
  await teleport(page, 9.5, 8.5, 1);
  await page.waitForTimeout(1200);
  const s = await waitGrounded(page);
  expect(s.x).toBeCloseTo(1.5);
  expect(s.y).toBeCloseTo(10.5);
  expect(s.z).toBeCloseTo(1);
});
