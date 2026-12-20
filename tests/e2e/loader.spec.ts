import { expect, test } from './base';

type W = { __game: any };
test('a level file request that never answers does not hang the menu', async ({ page }) => {
  let stalled = 0;
  await page.route('**/levels/level7.json', (route) => {
    if (stalled++ === 0) return; // first attempt: never answered (the request stays pending)
    return route.continue();
  });
  await page.goto('/?debug=1&menu');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'), null, { timeout: 30_000 });
  expect(stalled).toBeGreaterThanOrEqual(2); // the loader asked again
});
