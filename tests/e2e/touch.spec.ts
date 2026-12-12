import { expect, test, type CDPSession, type Page } from '@playwright/test';
import { catState, openGame, sim, teleport, waitGrounded } from './helpers';

/** Game coordinates (960×540) → page coordinates of the scaled canvas. */
async function toPage(page: Page, gx: number, gy: number): Promise<{ x: number; y: number }> {
  const r = await page.locator('#game canvas').boundingBox();
  return { x: r!.x + (gx * r!.width) / 960, y: r!.y + (gy * r!.height) / 540 };
}

type Finger = { id: number; gx: number; gy: number };

/** Sends a multi-touch event with every finger currently down (CDP: real touch events). */
async function touch(page: Page, cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', fingers: Finger[]): Promise<void> {
  const touchPoints = await Promise.all(fingers.map(async (f) => ({ id: f.id, ...(await toPage(page, f.gx, f.gy)) })));
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints });
  await page.waitForTimeout(50); // Phaser handles input on its next frame
}

const shown = (page: Page) => page.evaluate(() => (window as any).__game.scene.getScene('Hud').touch.shown as boolean);

test('on a desktop the touch controls stay hidden, even after a mouse click', async ({ page }) => {
  await openGame(page);
  await page.mouse.click(300, 300);
  await page.waitForTimeout(100);
  expect(await shown(page)).toBe(false);
});

test.describe('touch device', () => {
  test.use({ hasTouch: true });

  test('touch: stick moves the cat, a second finger on SALTO jumps, ❚❚ pauses', async ({ page }) => {
    const errors = await openGame(page);
    const cdp = await page.context().newCDPSession(page);
    await teleport(page, 2.5, 10.5, 1);
    const start = await waitGrounded(page);

    expect(await shown(page)).toBe(true); // touch-first device: visible from the start

    // Left thumb: press and drag right (screen right = world +x, −y).
    const stick: Finger = { id: 1, gx: 200, gy: 420 };
    await touch(page, cdp, 'touchStart', [stick]);
    stick.gx = 270;
    await touch(page, cdp, 'touchMove', [stick]);
    await sim(page, 0.4);
    const moved = await catState(page);
    expect(moved.x - start.x).toBeGreaterThan(0.5);
    expect(moved.y).toBeLessThan(start.y);

    // Right thumb on SALTO while still steering.
    const jump: Finger = { id: 2, gx: 960 - 88, gy: 540 - 88 };
    await touch(page, cdp, 'touchStart', [stick, jump]);
    await sim(page, 0.15);
    expect((await catState(page)).z).toBeGreaterThan(start.z + 0.4);
    await page.screenshot({ path: 'test-results/touch-controls.png' });
    await touch(page, cdp, 'touchEnd', [stick]);
    await touch(page, cdp, 'touchEnd', []);

    // Pause button, top right.
    await touch(page, cdp, 'touchStart', [{ id: 3, gx: 960 - 40, gy: 70 }]);
    await touch(page, cdp, 'touchEnd', []);
    await page.waitForFunction(() => (window as any).__game.scene.isPaused('Game'));
    expect(errors).toEqual([]);
  });

  test('the stick base trails a thumb that slides past its edge; jumping vibrates', async ({ page }) => {
    await page.addInitScript(() => {
      (window as any).__buzz = [];
      (Navigator.prototype as any).vibrate = function (p: unknown) {
        (window as any).__buzz.push(p);
        return true;
      };
    });
    await openGame(page);
    const cdp = await page.context().newCDPSession(page);
    await touch(page, cdp, 'touchStart', [{ id: 1, gx: 150, gy: 400 }]);
    await touch(page, cdp, 'touchMove', [{ id: 1, gx: 450, gy: 400 }]); // far past the 66 px radius
    const base = await page.evaluate(() => (window as any).__game.scene.getScene('Hud').touch.stickBase.x as number);
    expect(base).toBeGreaterThan(450 - 70);
    await touch(page, cdp, 'touchEnd', []);
    await touch(page, cdp, 'touchStart', [{ id: 2, gx: 960 - 88, gy: 540 - 88 }]);
    await touch(page, cdp, 'touchEnd', []);
    expect(await page.evaluate(() => (window as any).__buzz.length)).toBeGreaterThan(0);
  });
});
