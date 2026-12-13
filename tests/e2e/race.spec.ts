import { expect, test } from '@playwright/test';
import { encodeGhost } from '../../src/core/ghostShare';

type W = { __game: any; __gatto: any };

test('a ghost race link plays its level with the friend’s ghost', async ({ page }) => {
  const points = Array.from({ length: 120 }, (_, i) => [1.5 + i * 0.05, 14.5, 1]).flat();
  const code = await encodeGhost('level3', 'Briciola', { time: 6, points });
  await page.goto(`/?debug=1&clock=manual#ghost=${code}`);
  await page.waitForFunction(() => (window as unknown as W).__game?.scene.isActive('Game'));
  await page.waitForFunction(() => (window as unknown as W).__gatto?.scene.levelKey === 'level3');
  const rival = await page.evaluate(() => {
    const r = (window as unknown as W).__gatto.scene.rival;
    return r ? { name: r.name, time: r.time } : null;
  });
  expect(rival).toEqual({ name: 'Briciola', time: 6 });
  expect(await page.evaluate(() => location.hash)).toBe('');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.rivalGhost')!).level)).toBe('level3');
});
