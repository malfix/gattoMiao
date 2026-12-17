import { expect, test, type Page } from '@playwright/test';
import { openGame, teleport, waitGrounded, sim, pressUntilScene } from './helpers';

interface Snapshot {
  levelKey: string;
  mode: string;
  lives: number;
  fish: number;
  required: number;
  checkpointId: number;
  complete: boolean;
  checkpoint: { x: number; y: number; z: number };
}

const snap = (page: Page): Promise<Snapshot> =>
  page.evaluate(() => {
    const s = (window as unknown as { __gatto: { scene: Record<string, any> } }).__gatto.scene;
    return {
      levelKey: s.levelKey,
      mode: s.mode,
      lives: s.run.lives,
      fish: s.state.fish,
      required: s.state.required,
      checkpointId: s.state.checkpointId,
      complete: s.state.complete,
      checkpoint: s.state.checkpoint,
    };
  });

const activeScene = (page: Page, key: string) => page.waitForFunction((k) => (window as any).__game.scene.isActive(k), key);

test('collecting the required fish opens the kennel and finishes level 1', async ({ page }) => {
  const errors = await openGame(page);
  await waitGrounded(page);

  // Locked exit first: touching it does not complete the level.
  await teleport(page, 12.5, 0.5, 4);
  await sim(page, 0.2);
  expect((await snap(page)).complete).toBe(false);

  // Fish at (4,3) on the rock (h3), (3,7) on the flowers (h2), (12,10) on the cobbles, then the two
  // beyond the channel: (22,1) on the flowers (h2), (18,9) on the mossy hill (h3).
  for (const [x, y, z] of [
    [4.5, 3.5, 3],
    [3.5, 7.5, 2],
    [12.5, 10.5, 1],
    [22.5, 1.5, 2],
    [18.5, 9.5, 3],
  ] as const) {
    await teleport(page, x, y, z);
    await sim(page, 0.12);
  }
  let s = await snap(page);
  expect(s.fish).toBe(5);
  expect(s.required).toBe(5);
  await page.screenshot({ path: 'test-results/hud-open.png' });

  await teleport(page, 12.5, 0.5, 4);
  await sim(page, 0.2);
  expect((await snap(page)).complete).toBe(true);

  // Next level loads (Game scene restarted with level2), lives carried over.
  await page.waitForFunction(() => (window as any).__gatto.scene.levelKey === 'level2' && (window as any).__gatto.scene.state);
  s = await snap(page);
  expect(s.fish).toBe(0);
  expect(s.lives).toBe(7);
  expect(errors).toEqual([]);
});

test('a checkpoint becomes the respawn point and a fall costs a life', async ({ page }) => {
  await openGame(page);
  await waitGrounded(page);
  await teleport(page, 11.5, 5.5, 1); // checkpoint bowl at (11,5)
  await sim(page, 0.15);
  expect((await snap(page)).checkpointId).toBe(0);

  await teleport(page, 9.6, 8.5, 1.2); // over the water
  await sim(page, 4.5); // falls in, struggles, sinks
  const cat = await waitGrounded(page);
  const s = await snap(page);
  expect(s.lives).toBe(6);
  expect(cat.x).toBeCloseTo(11.5);
  expect(cat.y).toBeCloseTo(5.5);
});

test('losing all 7 lives shows Game Over; Enter starts a fresh run', async ({ page }) => {
  await openGame(page);
  await waitGrounded(page);
  await page.evaluate(() => {
    const s = (window as any).__gatto.scene;
    for (let i = 0; i < 7; i++) s.hurt(true);
  });
  await activeScene(page, 'GameOver');
  await page.screenshot({ path: 'test-results/game-over.png' });
  await pressUntilScene(page, 'Enter', 'Game'); // input is ignored briefly so held keys do not skip the screen
  await page.waitForFunction(() => (window as any).__gatto.scene.state);
  const s = await snap(page);
  expect(s.levelKey).toBe('level1');
  expect(s.lives).toBe(7);
});

test('hits during invulnerability are ignored', async ({ page }) => {
  await openGame(page);
  await waitGrounded(page);
  await page.evaluate(() => {
    const s = (window as any).__gatto.scene;
    s.hurt();
    s.hurt();
  });
  expect((await snap(page)).lives).toBe(6);
});
