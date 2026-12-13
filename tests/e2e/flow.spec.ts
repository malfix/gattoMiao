import { expect, test, type Page } from '@playwright/test';
import { catState, hold, openGame, sim, teleport, waitGrounded, pressUntilScene } from './helpers';
import { LEVELS } from '../../src/config';

const isActive = (page: Page, key: string) =>
  page.waitForFunction((k) => (window as any).__game.scene.isActive(k), key, { timeout: 15_000 });

/** Breaks every fish crate with a real scratch, collects every fish, then enters the kennel. */
async function clearLevel(page: Page, shot: string | null): Promise<void> {
  await page.waitForFunction(() => (window as any).__gatto?.scene.state && (window as any).__gatto.scene.mode === 'play');
  await sim(page, 0.3);
  // Screenshots of big levels are slow on a GPU-less CI runner: only when asked.
  if (shot) await page.screenshot({ path: `test-results/${shot}.png` });

  const crates = await page.evaluate(() =>
    (window as any).__gatto.scene.breakables
      .filter((b: any) => !b.broken && b.def.contains === 'fish')
      .map((b: any) => ({ x: b.x, y: b.y, z: b.z })),
  );
  for (const c of crates) {
    await teleport(page, c.x - 0.8, c.y, c.z);
    await sim(page, 0.08);
    await page.evaluate(() => {
      const cat = (window as any).__gatto.scene.cat;
      cat.facingX = 1;
      cat.facingY = 0;
    });
    await page.keyboard.press('j');
    await sim(page, 0.15);
  }
  const fish = await page.evaluate(() =>
    (window as any).__gatto.scene.fish.filter((f: any) => !f.collected).map((f: any) => ({ x: f.x, y: f.y, z: f.z })),
  );
  for (const f of fish) {
    await teleport(page, f.x, f.y, f.z);
    await sim(page, 0.08);
  }
  // Boss level: beat the seagull (its fight has its own test, boss.spec.ts).
  await page.evaluate(() => {
    const s = (window as any).__gatto.scene;
    if (!s.seagull) return;
    s.seagull.boss.phase = 'down';
    s.seagull.boss.hp = 0;
    s.state.bossAlive = false;
    s.exit.open();
  });
  const st = await page.evaluate(() => (window as any).__gatto.scene.state);
  expect(st.fish).toBeGreaterThanOrEqual(st.required);
  const e = await page.evaluate(() => {
    const x = (window as any).__gatto.scene.exit;
    return { x: x.x, y: x.y, z: x.z };
  });
  await teleport(page, e.x, e.y, e.z);
  await sim(page, 0.1);
}

test('menu starts the game with a fresh run', async ({ page }) => {
  const errors = await openGame(page, 'Menu', '&menu');
  await page.screenshot({ path: 'test-results/menu.png' });
  await page.keyboard.press('Enter');
  await isActive(page, 'Game');
  await isActive(page, 'Hud');
  const s = await page.evaluate(() => ({ key: (window as any).__gatto.scene.levelKey, lives: (window as any).__gatto.scene.run.lives }));
  expect(s).toEqual({ key: 'level1', lives: 7 });
  expect(errors).toEqual([]);
});

test('Esc pauses and resumes the game', async ({ page }) => {
  await openGame(page);
  await waitGrounded(page);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isPaused('Game'));
  await page.screenshot({ path: 'test-results/pause.png' });
  const before = await catState(page);
  await hold(page, ['d'], 300);
  expect((await catState(page)).x).toBeCloseTo(before.x);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !(window as any).__game.scene.isPaused('Game'));
  await hold(page, ['d'], 300);
  expect((await catState(page)).x).toBeGreaterThan(before.x + 0.3);
});

test('full run: every level in order → win screen → menu', async ({ page }) => {
  // 18 levels in a row: generous, CI runners render without a GPU.
  test.setTimeout(300_000);
  const errors = await openGame(page);
  for (const key of LEVELS) {
    const shot = key === LEVELS[0] ? `run-${key}` : null;
    await page.waitForFunction((k) => (window as any).__gatto?.scene.levelKey === k, key);
    await clearLevel(page, shot);
    await page.waitForFunction(() => (window as any).__gatto.scene.state?.complete === true);
  }
  await isActive(page, 'Win');
  await page.screenshot({ path: 'test-results/win.png' });
  // Every level is saved as completed, with a positive play time.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.progress') ?? 'null'));
  expect(Object.keys(saved.levels).sort()).toEqual([...LEVELS].sort());
  for (const rec of Object.values(saved.levels) as { bestFish: number; bestTime: number }[]) {
    expect(rec.bestFish).toBeGreaterThan(0);
    expect(rec.bestTime).toBeGreaterThan(0);
  }
  await pressUntilScene(page, 'Enter', 'Menu');
  expect(errors).toEqual([]);
});
