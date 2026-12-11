import { expect, test } from '@playwright/test';
import { openGame } from './helpers';

test('boots into the game scene and renders level 1 terrain', async ({ page }) => {
  const errors = await openGame(page);
  const info = await page.evaluate(() => {
    const s = (window as unknown as { __gatto: { scene: { level: { name: string }; terrain: { blocks: unknown[] } } } }).__gatto
      .scene;
    return { name: s.level.name, blocks: s.terrain.blocks.length };
  });
  expect(info.name).toBe('Il prato');
  expect(info.blocks).toBeGreaterThan(100);
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'test-results/smoke-level1.png' });
  expect(errors).toEqual([]);
});
