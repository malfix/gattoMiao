import { expect, test, type Page } from '@playwright/test';
import { openGame, sim, pressUntilScene } from './helpers';

const PROGRESS_KEY = 'gattoMiao.progress';
const isActive = (page: Page, key: string) => page.waitForFunction((k) => (window as any).__game.scene.isActive(k), key);
const levelSelect = (page: Page) => page.evaluate(() => (window as any).__game.scene.getScene('LevelSelect'));

/** Presses a key and waits a frame: Phaser drops repeats of one key within a single frame. */
async function press(page: Page, key: string): Promise<void> {
  await page.keyboard.press(key);
  await page.waitForTimeout(60);
}

async function seedProgress(page: Page, levels: Record<string, { bestFish: number; bestTime: number }>): Promise<void> {
  await page.addInitScript(([k, v]) => localStorage.setItem(k!, v!), [PROGRESS_KEY, JSON.stringify({ levels })]);
}

test('level select opens on the first unfinished level and starts a run there', async ({ page }) => {
  await seedProgress(page, { level1: { bestFish: 4, bestTime: 63.4 } });
  const errors = await openGame(page, 'Menu', '&menu');
  await press(page, 'ArrowDown'); // → "Seleziona livello"
  await press(page, 'Enter');
  await isActive(page, 'LevelSelect');
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'test-results/level-select.png' });

  const rows = await page.evaluate(() => (window as any).__game.scene.getScene('LevelSelect').rows.map((r: any) => r.text as string));
  expect(rows[0]).toContain('Il prato');
  expect(rows[0]).toContain('4/');
  expect(rows[0]).toContain('★☆☆'); // all fish; slower than par; old save without noHit
  expect(rows[0]).toContain('1:03.4');
  expect(rows[2]).toContain('bloccato');
  expect((await levelSelect(page)).cursor).toBe(1);

  await press(page, 'Enter');
  await isActive(page, 'Game');
  await page.waitForFunction(() => (window as any).__gatto?.scene.levelKey === 'level2');
  const run = await page.evaluate(() => (window as any).__gatto.scene.run);
  expect(run).toMatchObject({ lives: 7, startLevel: 'level2' });
  expect(errors).toEqual([]);
});

test('locked levels cannot be started', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await press(page, 'l');
  await isActive(page, 'LevelSelect');
  expect((await levelSelect(page)).cursor).toBe(0);
  await press(page, 'ArrowUp'); // wraps to level 3, locked
  await press(page, 'Enter');
  await page.waitForFunction(() =>
    ((window as any).__game.scene.getScene('LevelSelect').status.text as string).includes('Completa il livello precedente'),
  );
  expect(await page.evaluate(() => (window as any).__game.scene.isActive('Game'))).toBe(false);

  await press(page, 'Escape');
  await isActive(page, 'Menu');
});

test('game over restarts from the level the run started on', async ({ page }) => {
  await seedProgress(page, { level1: { bestFish: 3, bestTime: 50 } });
  await openGame(page, 'Menu', '&menu');
  await press(page, 'l');
  await isActive(page, 'LevelSelect');
  await press(page, 'Enter'); // cursor already on level 2
  await page.waitForFunction(() => (window as any).__gatto?.scene.levelKey === 'level2' && (window as any).__gatto.scene.state);

  await page.evaluate(() => {
    const s = (window as any).__gatto.scene;
    s.run.lives = 1;
    s.hurt(true);
  });
  await isActive(page, 'GameOver');
  await pressUntilScene(page, 'Enter', 'Game'); // end screens ignore input for 400 ms
  await page.waitForFunction(() => (window as any).__gatto?.scene.levelKey === 'level2' && (window as any).__gatto.scene.run.lives === 7);
});

test('the HUD timer runs during play', async ({ page }) => {
  await openGame(page);
  await sim(page, 0.6);
  const t = await page.evaluate(() => (window as any).__gatto.scene.elapsed as number);
  expect(t).toBeCloseTo(0.6, 1);
  await page.waitForTimeout(100); // the HUD redraws on its next frame
  const shown = await page.evaluate(() => (window as any).__game.scene.getScene('Hud').timeText.text as string);
  expect(shown).toMatch(/^0:0\d\.\d$/);
});
