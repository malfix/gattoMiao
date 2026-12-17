import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { catState, openGame, press, sim, teleport, useFixtureLevel, waitGrounded } from './helpers';

const rotation = (page: Page) => page.evaluate(() => (window as any).__gatto.scene.viewRotation as number);
const waitRotation = (page: Page, r: number) => page.waitForFunction((r) => (window as any).__gatto.scene.viewRotation === r, r);
/** Where the cat is drawn (world px of the scene). */
const catOnScreen = (page: Page) =>
  page.evaluate(() => {
    const s = (window as any).__gatto.scene.catView.sprite;
    return { x: s.x as number, y: s.y as number };
  });

test('Q / E turn the view; the arrows keep following the screen', async ({ page }) => {
  const errors = await openGame(page);
  await teleport(page, 2.5, 10.5, 1);
  await waitGrounded(page);
  expect(await rotation(page)).toBe(0);
  await page.screenshot({ path: 'test-results/rotation-0.png' });

  await press(page, 'e');
  await waitRotation(page, 1);
  await page.waitForTimeout(300); // fade back in
  await page.screenshot({ path: 'test-results/rotation-1.png' });

  // Screen right still moves the cat right on screen, not up or down.
  const a = await catOnScreen(page);
  await page.keyboard.down('ArrowRight');
  await sim(page, 0.4);
  await page.keyboard.up('ArrowRight');
  const b = await catOnScreen(page);
  expect(b.x - a.x).toBeGreaterThan(20);
  expect(Math.abs(b.y - a.y)).toBeLessThan(6);

  // Two turns back the other way wrap round to 3.
  await press(page, 'q');
  await waitRotation(page, 0);
  await page.waitForTimeout(300);
  await press(page, 'q');
  await waitRotation(page, 3);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/rotation-3.png' });
  await press(page, 'q');
  await waitRotation(page, 2);
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'test-results/rotation-2.png' });

  // The view does not touch the simulation: the cat still stands on the ground.
  expect((await catState(page)).grounded).toBe(true);
  expect(errors).toEqual([]);
});

test('in every view the cat faces the way it runs on screen', async ({ page }) => {
  const errors = await openGame(page);
  await teleport(page, 2.5, 10.5, 1);
  await waitGrounded(page);
  const drawn = () =>
    page.evaluate(() => {
      const s = (window as any).__gatto.scene.catView.sprite;
      return { view: (s.texture.key as string).split('-')[2], flip: s.flipX as boolean };
    });
  for (const r of [0, 1, 2, 3]) {
    if (r > 0) await page.evaluate(() => (window as any).__gatto.scene.applyTurn(1));
    for (const [key, want] of [
      ['ArrowRight', { view: 'side', flip: false }],
      ['ArrowLeft', { view: 'side', flip: true }],
      ['ArrowDown', { view: 'front', flip: false }],
      ['ArrowUp', { view: 'back', flip: false }],
    ] as const) {
      await page.keyboard.down(key);
      await sim(page, 0.2);
      await page.keyboard.up(key);
      expect({ rotation: r, key, ...(await drawn()) }).toEqual({ rotation: r, key, ...want });
    }
  }
  expect(errors).toEqual([]);
});

test('a hedgehog keeps facing the way it walks when the view turns', async ({ page }) => {
  await useFixtureLevel(page, fileURLToPath(new URL('./fixtures/mechanics.json', import.meta.url)));
  const errors = await openGame(page);
  await waitGrounded(page);
  // Walking along world +x shows on screen as: right, left, left, right for rotations 0..3
  // (the drawing faces right, so mirrored when it heads left).
  const flips: boolean[] = [];
  for (const r of [0, 1, 2, 3]) {
    flips.push(
      await page.evaluate((r) => {
        const s = (window as any).__gatto.scene;
        if (r > 0) s.applyTurn(1);
        const hog = s.roombas.find((e: any) => e.type === 'riccio');
        hog.fx = 1;
        hog.fy = 0;
        hog.redraw();
        return hog.sprite.flipX as boolean;
      }, r),
    );
  }
  expect(flips).toEqual([false, true, true, false]);
  expect(errors).toEqual([]);
});

test('a restarted level comes back in its authored view', async ({ page }) => {
  const errors = await openGame(page);
  await waitGrounded(page);
  await page.evaluate(() => (window as any).__gatto.scene.applyTurn(1));
  expect(await rotation(page)).toBe(1);
  await sim(page, 0.5);
  await page.evaluate(() => (window as any).__gatto.scene.scene.restart({ levelKey: 'level1' }));
  await page.waitForFunction(() => (window as any).__gatto?.scene.cat !== undefined);
  expect(await rotation(page)).toBe(0);
  expect(errors).toEqual([]);
});

test.describe('touch device', () => {
  test.use({ hasTouch: true });

  async function tap(page: Page, cdp: CDPSession, gx: number, gy: number): Promise<void> {
    const r = await page.locator('#game canvas').boundingBox();
    const p = { id: 1, x: r!.x + (gx * r!.width) / 960, y: r!.y + (gy * r!.height) / 540 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [p] });
    await page.waitForTimeout(50);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(50);
  }

  test('the ⟳ and ⟲ buttons turn the view; ❚❚ above them still pauses', async ({ page }) => {
    const errors = await openGame(page);
    const cdp = await page.context().newCDPSession(page);
    await waitGrounded(page);
    await tap(page, cdp, 960 - 40, 132); // ⟳
    await waitRotation(page, 1);
    await page.waitForTimeout(300);
    await page.screenshot({ path: 'test-results/rotation-touch.png' });
    await tap(page, cdp, 960 - 100, 132); // ⟲
    await waitRotation(page, 0);
    await tap(page, cdp, 960 - 40, 70); // ❚❚
    await page.waitForFunction(() => (window as any).__game.scene.isPaused('Game'));
    expect(errors).toEqual([]);
  });
});
