import { expect, test, type Page } from '@playwright/test';
import { catState, openGame, sim, teleport } from './helpers';

const turn = (page: Page, quarters: number) => page.evaluate((q) => (window as any).__gatto.scene.applyTurn(q), quarters);
const mode = (page: Page) => page.evaluate(() => (window as any).__gatto.scene.mode as string);

test('a shadow bridge holds the cat in every view but its own', async ({ page }, info) => {
  const errors = await openGame(page, 'Game', '&level=level37');
  await page.screenshot({ path: info.outputPath('shadow-melted.png') });
  // View 0 is the shadow bridge's own: melted, the cat dropped on it falls into the water.
  await teleport(page, 8.5, 2.5, 1.3);
  await sim(page, 0.6);
  expect(await mode(page)).toBe('drowning');
  await sim(page, 4);

  // Any other view: it stands on it.
  await turn(page, -1);
  await sim(page, 0.1);
  await teleport(page, 8.5, 2.5, 1.3);
  await sim(page, 0.8);
  const c = await catState(page);
  expect(c.grounded).toBe(true);
  expect(c.z).toBeCloseTo(1, 1);
  await page.screenshot({ path: info.outputPath('shadow-solid.png') });

  // Turning back to its view melts it under the cat.
  await turn(page, 1);
  await sim(page, 0.6);
  expect(await mode(page)).toBe('drowning');
  expect(errors).toEqual([]);
});

test('world 5 levels load without errors', async ({ page }, info) => {
  for (const key of ['level38', 'level41', 'level44', 'level45']) {
    const errors = await openGame(page, 'Game', `&level=${key}`);
    await sim(page, 0.5);
    await page.screenshot({ path: info.outputPath(`${key}.png`) });
    expect(errors, key).toEqual([]);
  }
});
