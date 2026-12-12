import { expect, test } from '@playwright/test';
import { openGame, sim, teleport, waitGrounded } from './helpers';

type W = { __gatto: { scene: any }; __game: any };

test('the bell, the best-run ghost and the statistics are saved when the level is completed', async ({ page }) => {
  await openGame(page);
  await waitGrounded(page);
  await page.keyboard.down('d');
  await sim(page, 0.5); // a little movement for the ghost
  await page.keyboard.up('d');
  const bell = await page.evaluate(() => {
    const b = (window as unknown as W).__gatto.scene.bell;
    return { x: b.x, y: b.y, z: b.z };
  });
  await teleport(page, bell.x, bell.y, bell.z);
  await sim(page, 0.1);
  expect(await page.evaluate(() => (window as unknown as W).__gatto.scene.bell.collected)).toBe(true);

  // Open the exit and walk in.
  const exit = await page.evaluate(() => {
    const s = (window as unknown as W).__gatto.scene;
    s.state.fish = s.state.required;
    return { x: s.exit.x, y: s.exit.y, z: s.exit.z };
  });
  await teleport(page, exit.x, exit.y, exit.z);
  await sim(page, 0.2);
  await page.waitForFunction(() => (window as unknown as W).__gatto.scene.state.complete === true);

  const saved = await page.evaluate(() => ({
    progress: JSON.parse(localStorage.getItem('gattoMiao.progress')!),
    ghost: JSON.parse(localStorage.getItem('gattoMiao.ghost.level1')!),
    stats: JSON.parse(localStorage.getItem('gattoMiao.stats')!),
  }));
  expect(saved.progress.levels.level1.bell).toBe(true);
  expect(saved.ghost.t).toBeGreaterThan(0.5);
  expect(saved.ghost.p.length).toBeGreaterThan(30);
  expect(saved.stats.levelsCompleted).toBe(1);
  expect(saved.stats.playTime).toBeGreaterThan(0.5);

  // Replaying the level shows the ghost.
  await page.goto('/?debug=1&clock=manual');
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Game'));
  expect(await page.evaluate(() => !!(window as unknown as W).__gatto.scene.ghost)).toBe(true);
});

test('the statistics screen lists the saved counters', async ({ page }) => {
  await page.goto('/?debug=1&menu');
  await page.evaluate(() => localStorage.setItem('gattoMiao.stats', JSON.stringify({ fish: 42, jumps: 7 })));
  await page.reload();
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Menu'));
  await page.keyboard.press('t');
  await page.waitForFunction(() => (window as unknown as W).__game.scene.isActive('Stats'));
  const rows = await page.evaluate(() => (window as unknown as W).__game.scene.getScene('Stats').rows as [string, string][]);
  expect(rows.find(([l]) => l === 'Pesci raccolti')?.[1]).toBe('42');
  expect(rows.find(([l]) => l === 'Salti')?.[1]).toBe('7');
});
