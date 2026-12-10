import { expect, test } from '@playwright/test';

test('manifest and icons are served', async ({ page, request }) => {
  await page.goto('/');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  const manifest = await (await request.get(href!)).json();
  expect(manifest).toMatchObject({ name: 'gattoMiao', display: 'fullscreen', orientation: 'landscape', start_url: './' });
  for (const icon of manifest.icons as { src: string }[]) expect((await request.get(icon.src)).status(), icon.src).toBe(200);
});

test('after one visit the game starts and plays offline', async ({ page, context }) => {
  // First visit online: the service worker installs, precaches the build and takes control.
  await page.goto('/');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 15_000 });

  await context.setOffline(true);
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  // Same origin, so the worker answers; debug only exposes the scenes to the test.
  await page.goto('/?debug=1&menu');
  await page.waitForFunction(() => (window as any).__game?.scene.isActive('Menu'));
  await page.keyboard.press('Enter'); // Nuova partita: level1.json comes from the cache
  await page.waitForFunction(() => (window as any).__gatto?.scene.state !== undefined);
  expect(await page.evaluate(() => (window as any).__gatto.scene.levelKey)).toBe('level1');
  expect(errors).toEqual([]);
  await context.setOffline(false);
});
