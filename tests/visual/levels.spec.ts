import { expect, test } from '@playwright/test';

type W = { __game?: { scene: { isActive(k: string): boolean } } };

/** A level and where to put the cat (the camera frames it). */
const SHOTS: [string, number, number, number][] = [
  ['level1', 1.5, 10.5, 1],
  ['level3', 13.5, 14.5, 1],
  ['level4', 9.5, 8.5, 3],
  ['level6', 15.5, 8.5, 1],
  ['level8', 8.5, 12.5, 1],
  ['level9', 7.5, 9.5, 1],
  ['level12', 4.5, 8.5, 1],
  ['level14', 1.5, 12.5, 2],
  ['level16', 2.5, 12.5, 1],
];

for (const [level, x, y, z] of SHOTS)
  test(`${level} looks as before`, async ({ page }) => {
    await page.goto(`/?debug=1&freeze&clock=manual&level=${level}`);
    await page.waitForFunction(() => (window as W).__game?.scene.isActive('Game') === true);
    await page.evaluate(([x, y, z]) => {
      const g = (window as any).__gatto;
      g.teleport(x, y, z);
      g.scene.cameras.main.setLerp(1, 1); // no easing: the camera lands exactly on the cat
    }, [x, y, z]);
    await page.waitForTimeout(800);
    await expect(page.locator('#game canvas')).toHaveScreenshot(`${level}.png`);
  });
