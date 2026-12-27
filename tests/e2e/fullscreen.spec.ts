import { expect, test, type Page } from './base';
import { openGame } from './helpers';

const NOTCH = 47;
const view = (page: Page) =>
  page.evaluate(() => {
    const g = (window as any).__game;
    const r = document.querySelector('#game canvas')!.getBoundingClientRect();
    const hud = g.scene.getScene('Hud');
    return { canvas: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)], jump: hud.touch?.buttons[0].x as number, paused: hud.pauseLayer?.visible as boolean };
  });

test.describe('phone, 19.5:9', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

  test('the game fills the screen, buttons clear of the notch', async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setSafeAreaInsetsOverride' as never, { insets: { left: NOTCH, right: NOTCH } } as never);
    const errors = await openGame(page);
    const v = await view(page);
    expect(v.canvas[0]).toBeLessThanOrEqual(1);
    expect(v.canvas[2]).toBeGreaterThanOrEqual(842);
    expect(v.canvas[3]).toBeGreaterThanOrEqual(388);
    const width = (540 * 844) / 390;
    expect(v.jump + 60).toBeLessThanOrEqual(width - (NOTCH * 540) / 390 + 1);
    await page.screenshot({ path: 'test-results/phone-game.png' });
    expect(errors).toEqual([]);
  });

  test('browser bars coming and going resize the view, and a pause survives it', async ({ page }) => {
    const errors = await openGame(page);
    await page.waitForFunction(() => (window as any).__game.scene.isActive('Hud'));
    await page.evaluate(() => (window as any).__game.scene.getScene('Hud').togglePause());
    const before = await view(page);
    await page.setViewportSize({ width: 800, height: 400 });
    await expect.poll(async () => (await view(page)).jump).toBeLessThan(before.jump);
    const after = await view(page);
    expect(after.canvas).toEqual([0, 0, 800, 400]);
    expect(after.paused).toBe(true);
    await page.evaluate(() => (window as any).__game.scene.getScene('Hud').togglePause());
    await page.setViewportSize({ width: 844, height: 390 });
    await expect.poll(async () => (await view(page)).jump).toBe(before.jump);
    expect((await view(page)).paused).toBe(false);
    expect(errors).toEqual([]);
  });

  test('the first tap goes full screen', async ({ page }) => {
    await openGame(page, 'Menu', '&menu');
    expect(await page.evaluate(() => !!document.fullscreenElement)).toBe(false);
    await page.touchscreen.tap(700, 370);
    await expect.poll(() => page.evaluate(() => !!document.fullscreenElement)).toBe(true);
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'test-results/phone-menu.png' });
  });
});
