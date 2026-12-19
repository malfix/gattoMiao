import { expect, test, type Page } from '@playwright/test';
import { catState, openGame, sim, teleport } from './helpers';

const turn = (page: Page, quarters: number) => page.evaluate((q) => (window as any).__gatto.scene.applyTurn(q), quarters);
const mode = (page: Page) => page.evaluate(() => (window as any).__gatto.scene.mode as string);

test('a light bridge holds the cat only in its view', async ({ page }, info) => {
  const errors = await openGame(page, 'Game', '&level=level28');
  // Unlit (view 0): the cat dropped on the bridge falls into the water.
  await teleport(page, 8.5, 1.5, 1.3);
  await sim(page, 0.6);
  expect(await mode(page)).toBe('drowning');
  await sim(page, 4);

  // Lit after one clockwise turn: it stands on it.
  await turn(page, 1);
  await sim(page, 0.1);
  await teleport(page, 8.5, 1.5, 1.3);
  await sim(page, 0.8);
  let c = await catState(page);
  expect(c.grounded).toBe(true);
  expect(c.z).toBeCloseTo(1, 1);
  await page.screenshot({ path: info.outputPath('bridge-lit.png') });

  // Turning away puts it out under the cat.
  await turn(page, -1);
  await sim(page, 0.6);
  expect(await mode(page)).toBe('drowning');
  await page.screenshot({ path: info.outputPath('bridge-unlit.png') });
  expect(errors).toEqual([]);
});

test('a cardboard box takes the cat to the other box of its pair', async ({ page }, info) => {
  const errors = await openGame(page, 'Game', '&level=level29');
  await teleport(page, 1.6, 1.5, 1.2);
  await sim(page, 0.3);
  await page.screenshot({ path: info.outputPath('boxes-before.png') });
  await teleport(page, 2.5, 1.5, 1.2);
  await sim(page, 0.5);
  const c = await catState(page);
  expect(c.x).toBeCloseTo(11.5, 1);
  expect(c.y).toBeCloseTo(1.5, 1);
  await sim(page, 0.5);
  await page.screenshot({ path: info.outputPath('boxes-after.png') });
  expect(errors).toEqual([]);
});

test('the owl boss level loads with its bridge', async ({ page }, info) => {
  const errors = await openGame(page, 'Game', '&level=level36');
  await sim(page, 1.5);
  await page.screenshot({ path: info.outputPath('owl.png') });
  expect(errors).toEqual([]);
});
