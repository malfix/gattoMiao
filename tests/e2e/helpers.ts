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
  __gatto?: { cat(): CatState; teleport(x: number, y: number, z: number): void };
};

/** Opens the game in debug mode and waits for the given scene. Returns collected page errors. */
export async function openGame(page: Page, scene = 'Game', query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`/?debug=1${query}`);
  await expect(page.locator('#game canvas')).toBeVisible();
  await page.waitForFunction((s) => (window as DebugWindow).__game?.scene.isActive(s) === true, scene);
  return errors;
}

export const catState = (page: Page) => page.evaluate(() => (window as DebugWindow).__gatto!.cat());

export const teleport = (page: Page, x: number, y: number, z: number) =>
  page.evaluate(([x, y, z]) => (window as DebugWindow).__gatto!.teleport(x!, y!, z!), [x, y, z]);

/** Holds keys for `ms` milliseconds. */
export async function hold(page: Page, keys: string[], ms: number): Promise<void> {
  for (const k of keys) await page.keyboard.down(k);
  await page.waitForTimeout(ms);
  for (const k of keys) await page.keyboard.up(k);
}

export async function waitGrounded(page: Page): Promise<CatState> {
  await page.waitForFunction(() => (window as DebugWindow).__gatto!.cat().grounded);
  return catState(page);
}

/** Serves a fixture file in place of level1.json, so tests can use purpose-built levels. */
export async function useFixtureLevel(page: Page, fixturePath: string): Promise<void> {
  await page.route('**/levels/level1.json', (route) => route.fulfill({ path: fixturePath }));
}

export const lives = (page: Page) => page.evaluate(() => (window as any).__gatto.scene.run.lives as number);
