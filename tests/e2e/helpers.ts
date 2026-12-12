import { expect, type Page } from '@playwright/test';

export interface CatState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
}

type DebugWindow = Window & {
  __game?: { scene: { isActive(k: string): boolean; getScene(k: string): unknown } };
  __gatto?: {
    cat(): CatState;
    teleport(x: number, y: number, z: number): void;
    advance(seconds: number): void;
    settle(max?: number): number;
    scene: { manualClock: boolean };
  };
};

/**
 * Opens the game in debug mode and waits for the given scene. Returns collected page errors.
 * Straight into the Game scene the physics runs on a manual clock (advance it with `sim`, `hold`,
 * `waitGrounded`, `simUntil`), so results do not depend on the frame rate of a loaded machine.
 * Pass `&clock=real` in `query` to opt out.
 */
export async function openGame(page: Page, scene = 'Game', query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const clock = scene === 'Game' && !query.includes('clock=') ? '&clock=manual' : '';
  await page.goto(`/?debug=1${query}${clock}`);
  await expect(page.locator('#game canvas')).toBeVisible();
  await page.waitForFunction((s) => (window as DebugWindow).__game?.scene.isActive(s) === true, scene);
  return errors;
}

export const catState = (page: Page) => page.evaluate(() => (window as DebugWindow).__gatto!.cat());

export const teleport = (page: Page, x: number, y: number, z: number) =>
  page.evaluate(([x, y, z]) => (window as DebugWindow).__gatto!.teleport(x!, y!, z!), [x, y, z]);

const isManual = (page: Page) => page.evaluate(() => (window as DebugWindow).__gatto?.scene.manualClock === true);

/** Runs `seconds` of game simulation: exactly, on the manual clock; otherwise waits that long. */
export async function sim(page: Page, seconds: number): Promise<void> {
  if (await isManual(page)) await page.evaluate((s) => (window as DebugWindow).__gatto!.advance(s), seconds);
  else await page.waitForTimeout(seconds * 1000);
}

/**
 * Advances the simulation in 1/60 s slices until `done(cat)` holds (at most `max` s).
 * The loop runs inside the page in one call (fast on a loaded machine), so `done` must be a
 * self-contained function of the cat state (no outer variables).
 */
export async function simUntil(page: Page, done: (c: CatState) => boolean, max = 3): Promise<CatState> {
  if (!(await isManual(page))) {
    await page.waitForFunction(`(${done.toString()})(window.__gatto.cat())`, undefined, { timeout: max * 1000 + 5000 });
    return catState(page);
  }
  const ok = await page.evaluate(
    ([src, max]) => {
      const g = (window as DebugWindow).__gatto!;
      const f = (0, eval)(`(${src})`) as (c: CatState) => boolean;
      for (let t = 0; t <= max; t += 1 / 60) {
        if (f(g.cat())) return true;
        g.advance(1 / 60);
      }
      return f(g.cat());
    },
    [done.toString(), max] as const,
  );
  if (!ok) throw new Error(`simUntil: ${done.toString()} not reached in ${max} s`);
  return catState(page);
}

/** Holds keys for `ms` milliseconds of game time. */
export async function hold(page: Page, keys: string[], ms: number): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await sim(page, ms / 1000);
  for (const k of keys) await page.keyboard.up(k);
}

export async function waitGrounded(page: Page): Promise<CatState> {
  if (await isManual(page)) await page.evaluate(() => (window as DebugWindow).__gatto!.settle());
  else await page.waitForFunction(() => (window as DebugWindow).__gatto!.cat().grounded);
  return catState(page);
}

/** Serves a fixture file in place of level1.json, so tests can use purpose-built levels. */
export async function useFixtureLevel(page: Page, fixturePath: string): Promise<void> {
  await page.route('**/levels/level1.json', (route) => route.fulfill({ path: fixturePath }));
}

export const lives = (page: Page) => page.evaluate(() => (window as any).__gatto.scene.run.lives as number);

/**
 * Presses `key` until scene `sceneKey` is active. End screens ignore input for their first 400 ms
 * of game time, which on a loaded machine is longer than 400 ms of real time.
 */
export async function pressUntilScene(page: Page, key: string, sceneKey: string, tries = 20): Promise<void> {
  for (let i = 0; i < tries; i++) {
    if (await page.evaluate((k) => (window as DebugWindow).__game!.scene.isActive(k), sceneKey)) return;
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  }
  throw new Error(`pressUntilScene: ${sceneKey} never became active`);
}

/** Waits for `n` rendered frames of the page (Phaser reads keys once per frame). */
export const frames = (page: Page, n = 2) =>
  page.evaluate((n) => new Promise<void>((done) => {
    const tick = (k: number) => (k <= 0 ? done() : requestAnimationFrame(() => tick(k - 1)));
    tick(n);
  }), n);

/**
 * Presses a key `times` times, a couple of frames apart: Phaser drops repeats of one key within a
 * single frame, and frames (not wall-clock waits) are what matters on a loaded machine.
 */
export async function press(page: Page, key: string, times = 1): Promise<void> {
  for (let i = 0; i < times; i++) {
    await page.keyboard.press(key);
    await frames(page);
  }
}
