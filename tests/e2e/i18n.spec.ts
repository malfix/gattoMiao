import { expect, test, type Page } from '@playwright/test';
import { openGame } from './helpers';

test.use({ locale: 'en-US' });

const menuLabels = (page: Page) =>
  page.evaluate(() => (window as any).__game.scene.getScene('Menu').items.map((i: any) => i.label as string) as string[]);

async function press(page: Page, key: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await page.waitForTimeout(60);
  }
}

test('an English browser gets English; the menu switches language and remembers it', async ({ page }) => {
  const errors = await openGame(page, 'Menu', '&menu');
  expect((await menuLabels(page))[0]).toBe('New game');
  expect(await page.evaluate(() => document.documentElement.lang)).toBe('en');
  await page.screenshot({ path: 'test-results/menu-en.png' });

  // Level select in English: level names come from the translation table.
  await press(page, 'l');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('LevelSelect'));
  const rows = await page.evaluate(() => (window as any).__game.scene.getScene('LevelSelect').rows.map((r: any) => r.text as string));
  expect(rows[0]).toContain('The meadow');
  expect(rows[1]).toContain('locked');
  await page.screenshot({ path: 'test-results/levels-en.png' });
  await press(page, 'Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Menu'));

  await press(page, 'ArrowDown', 4); // → Language: English
  await press(page, 'Enter');
  await page.waitForFunction(() => (window as any).__game.scene.getScene('Menu').items?.[0]?.label === 'Nuova partita');
  expect(await page.evaluate(() => localStorage.getItem('gattoMiao.lang'))).toBe('it');

  await page.reload();
  await page.waitForFunction(() => (window as any).__game?.scene.isActive('Menu'));
  expect((await menuLabels(page))[0]).toBe('Nuova partita');
  expect(errors).toEqual([]);
});

test('in-game texts are English: level title and hints with the player keys', async ({ page }) => {
  await openGame(page);
  await page.waitForFunction(() => (window as any).__game.scene.getScene('Hud').hintText.text !== '');
  const hud = await page.evaluate(() => {
    const h = (window as any).__game.scene.getScene('Hud');
    return { title: h.titleText.text as string, hint: h.hintText.text as string };
  });
  expect(hud.title).toBe('The meadow');
  expect(hud.hint).toBe('WASD / ↑←↓→: move');
});
