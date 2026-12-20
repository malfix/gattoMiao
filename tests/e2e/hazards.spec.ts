import { expect, test } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { catState, hold, lives, openGame, teleport, useFixtureLevel, waitGrounded, sim } from './helpers';

type W = { __gatto: { scene: any } };

const FIXTURE = fileURLToPath(new URL('./fixtures/hazards.json', import.meta.url));

test.beforeEach(async ({ page }) => {
  await useFixtureLevel(page, FIXTURE);
  await openGame(page);
  await waitGrounded(page);
});

test('spikes cost a life and respawn the cat at the start', async ({ page }) => {
  await teleport(page, 8.5, 1.5, 1.3);
  await sim(page, 0.3);
  expect(await lives(page)).toBe(6);
  const c = await catState(page);
  expect(c.x).toBeCloseTo(0.5);
  expect(c.y).toBeCloseTo(0.5);
});

test('the mud trap costs a life at once', async ({ page }) => {
  await teleport(page, 8.5, 5.5, 1.2);
  await sim(page, 0.3);
  expect(await lives(page)).toBe(6);
});

test('open water: the cat stays afloat struggling, then sinks and loses a life', async ({ page }) => {
  await teleport(page, 5.5, 5.5, 1.2);
  await sim(page, 1.2);
  const afloat = await page.evaluate(() => {
    const s = (window as unknown as W).__gatto.scene;
    return { mode: s.mode as string, z: s.cat.body.z as number };
  });
  expect(afloat.mode).toBe('drowning');
  expect(afloat.z).toBeCloseTo(0.2); // held at the surface
  expect(await lives(page)).toBe(7); // not yet
  await sim(page, 2.6);
  expect(await lives(page)).toBe(6);
});

test('touching a roomba costs a life; invulnerability prevents a second hit', async ({ page }) => {
  await teleport(page, 2.5, 3.5, 1); // on the stationary roomba
  await sim(page, 0.2);
  expect(await lives(page)).toBe(6);
  await teleport(page, 2.5, 3.5, 1);
  await sim(page, 0.2);
  expect(await lives(page)).toBe(6);
});

test('a scratch destroys a roomba without being hurt', async ({ page }) => {
  // Stationary roomba at (2.5, 3.5); stand 0.8 west (-x) and face +x.
  await teleport(page, 1.7, 3.5, 1);
  await waitGrounded(page);
  await page.evaluate(() => {
    const c = (window as any).__gatto.scene.cat;
    c.facingX = 1;
    c.facingY = 0;
  });
  await page.keyboard.press('j');
  await sim(page, 0.2);
  const dead = await page.evaluate(() => (window as any).__gatto.scene.roombas[1].dead);
  expect(dead).toBe(true);
  expect(await lives(page)).toBe(7);
  // Walking through where it was is now safe.
  await hold(page, ['d', 's'], 300);
  expect(await lives(page)).toBe(7);
});

test('a moving platform carries the cat across the void', async ({ page }) => {
  // Step on while the platform rests at its start (it dwells 1 s at each end).
  const atStart = () =>
    page.evaluate(() => {
      const p = (window as any).__gatto.scene.platforms[0];
      return p.patrol.holding > 0.6 && p.solid.box.minX < 5.05;
    });
  for (let t = 0; !(await atStart()); t += 1 / 30) {
    if (t > 15) throw new Error('platform never rested at its start');
    await sim(page, 1 / 30);
  }
  const px0 = await page.evaluate(() => (window as any).__gatto.scene.platforms[0].solid.box.minX as number);
  await teleport(page, px0 + 0.5, 3.5, 1.05);
  await waitGrounded(page);
  const sample = () =>
    page.evaluate(() => {
      const s = (window as any).__gatto.scene;
      return { cat: (window as any).__gatto.cat(), px: s.platforms[0].solid.box.minX as number };
    });
  const a = await sample();
  await sim(page, 1.3); // rest of the dwell + ~0.6 s of travel
  const b = await sample();
  const c0 = a.cat;
  const c1 = b.cat;
  expect(c1.grounded).toBe(true);
  expect(c1.z).toBeCloseTo(1);
  // The cat moved exactly as much as the platform did.
  expect(c1.x - c0.x).toBeCloseTo(b.px - a.px, 2);
  expect(c1.x).toBeGreaterThan(c0.x + 0.3);
  await page.screenshot({ path: 'test-results/platform-ride.png' });
  expect(await lives(page)).toBe(7);
});

test('landing on a roomba knocks it out and bounces the cat, without being hurt', async ({ page }) => {
  // Stationary roomba at (2.5, 3.5) on ground z = 1: drop the cat on it from above.
  await teleport(page, 2.5, 3.5, 2.6);
  let bounced = false;
  for (let i = 0; i < 12 && !bounced; i++) {
    await sim(page, 0.05);
    bounced = await page.evaluate(() => (window as any).__gatto.scene.roombas[1].dead);
  }
  expect(bounced).toBe(true);
  const c = await catState(page);
  expect(c.z).toBeGreaterThan(1.05); // still airborne from the bounce
  await waitGrounded(page);
  expect(await lives(page)).toBe(7);
});
