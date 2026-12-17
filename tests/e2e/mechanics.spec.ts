import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { catState, lives, openGame, sim, teleport, useFixtureLevel, waitGrounded } from './helpers';

const FIXTURE = fileURLToPath(new URL('./fixtures/mechanics.json', import.meta.url));
type W = { __gatto: { scene: any } };

test.beforeEach(async ({ page }) => {
  await useFixtureLevel(page, FIXTURE);
  await openGame(page);
  await waitGrounded(page);
});

test('crumbling planks hold the cat briefly, drop it into the water, then come back', async ({ page }) => {
  await teleport(page, 7.5, 1.5, 1.05);
  await sim(page, 0.3);
  expect((await catState(page)).z).toBeCloseTo(1, 1); // still standing
  await sim(page, 1.2);
  const phase = () => page.evaluate(() => (window as unknown as W).__gatto.scene.crumbles[3].state.phase as string);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.mode as string)).toBe('drowning'); // fell in
  expect(await phase()).toBe('gone');
  await sim(page, 3.2);
  expect(await lives(page)).toBe(6); // sank
  expect(await phase()).toBe('solid');
});

test('scratching the lever raises the bridge and lowers the gate', async ({ page }) => {
  const solids = () => page.evaluate(() => (window as unknown as W).__gatto.scene.world.solids.length as number);
  const before = await solids();
  // Lever at (2,3): stand west of it, face +x, scratch.
  await teleport(page, 1.4, 3.5, 1);
  await waitGrounded(page);
  await page.evaluate(() => {
    const c = (window as unknown as W).__gatto.scene.cat;
    c.facingX = 1;
    c.facingY = 0;
  });
  await page.keyboard.press('j');
  await sim(page, 0.2);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.levers[0].pulled)).toBe(true);
  // + 7 bridge planks, − 1 gate.
  expect(await solids()).toBe(before + 6);
  // Walk across the bridge.
  await teleport(page, 7.5, 3.5, 1.05);
  await sim(page, 1);
  expect(await lives(page)).toBe(7);
  expect((await catState(page)).z).toBeCloseTo(1, 1);
});

test('the wind pushes a standing cat along', async ({ page }) => {
  await teleport(page, 0.5, 5.5, 1);
  await waitGrounded(page);
  const x0 = (await catState(page)).x;
  await sim(page, 0.5);
  expect((await catState(page)).x - x0).toBeGreaterThan(1.2);
});

test('ice keeps the cat sliding; mud slows it down', async ({ page }) => {
  await teleport(page, 0.5, 7.5, 1);
  await waitGrounded(page);
  await page.evaluate(() => {
    const b = (window as unknown as W).__gatto.scene.cat.body;
    b.vx = 4;
  });
  await sim(page, 0.4);
  const c = await catState(page);
  expect(c.vx).toBeGreaterThan(3); // barely slowed down on ice (normal ground: stopped in 0.1 s)
  // Mud: running east from (11,7) for 1 s covers about half the normal distance.
  await teleport(page, 11.2, 7.5, 1);
  await waitGrounded(page);
  await page.keyboard.down('d');
  await page.keyboard.down('s');
  await sim(page, 0.4);
  await page.keyboard.up('d');
  await page.keyboard.up('s');
  expect(Math.hypot((await catState(page)).vx, (await catState(page)).vy)).toBeLessThan(2.5);
});

test('a curled hedgehog shrugs off a scratch', async ({ page }) => {
  await page.evaluate(() => {
    const r = (window as unknown as W).__gatto.scene.roombas[0];
    r.brain.mode = 'curl';
    r.brain.timer = 5;
  });
  const r = await page.evaluate(() => {
    const e = (window as unknown as W).__gatto.scene.roombas[0];
    return { x: e.x, y: e.y };
  });
  await teleport(page, r.x - 0.8, r.y, 1);
  await waitGrounded(page);
  await page.evaluate(() => {
    const c = (window as unknown as W).__gatto.scene.cat;
    c.facingX = 1;
    c.facingY = 0;
  });
  await page.keyboard.press('j');
  await sim(page, 0.1);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.roombas[0].dead)).toBe(false);
});
