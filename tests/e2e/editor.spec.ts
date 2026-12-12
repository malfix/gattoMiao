import { expect, test } from '@playwright/test';

test('the editor paints a level, checks it, and play-tests it in the game', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/?editor');
  const canvas = page.locator('#ed canvas');
  await expect(canvas).toBeVisible();
  // A new level is valid and beatable out of the box.
  await expect(page.locator('#ed .check')).toContainText('Livello valido');
  await expect(page.locator('#ed .check')).toContainText('Cuccia raggiungibile');

  // Fish tool: drop a fish on the island, then require it.
  await page.keyboard.press('f');
  const box = (await canvas.boundingBox())!;
  const cell = box.width / 12; // new level: 12 × 10
  await page.mouse.click(box.x + cell * 5.5, box.y + cell * 5.5);
  await expect(page.locator('#ed .check')).toContainText('Pesci raggiungibili: 1 / 1');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.editorLevel')!));
  expect(saved.fish).toEqual([{ x: 5, y: 5 }]);

  // Undo removes it.
  await page.keyboard.press('Control+z');
  await expect(page.locator('#ed .check')).toContainText('Pesci raggiungibili: 0 / 0');
  await page.keyboard.press('Control+Shift+z');

  // Play: the game runs the edited level.
  await page.click('#ed .play');
  await page.waitForFunction(() => new URLSearchParams(location.search).get('play') === 'custom');
  await page.waitForFunction(() => document.querySelector('#game canvas') !== null);
  expect(errors).toEqual([]);
});
