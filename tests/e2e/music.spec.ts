import { expect, test, type Page } from '@playwright/test';
import { openGame } from './helpers';

/** Counts oscillators started through Web Audio (music notes + SFX). */
async function countOscillators(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as any;
    w.__osc = 0;
    const orig = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args: any[]) {
      w.__osc++;
      return orig.apply(this, args as any);
    };
  });
}

const oscillators = (page: Page) => page.evaluate(() => (window as any).__osc as number);

test('music starts after the first input and keeps playing in menus and in game', async ({ page }) => {
  await countOscillators(page);
  const errors = await openGame(page, 'Menu', '&menu');
  await page.waitForTimeout(300);
  expect(await oscillators(page)).toBe(0); // no audio before a user gesture

  await page.keyboard.press('g'); // any menu action unlocks audio
  await page.waitForFunction(() => (window as any).__game.scene.isActive('CatSelect'));
  const a = await oscillators(page);
  await page.waitForTimeout(2500);
  const b = await oscillators(page);
  expect(b - a).toBeGreaterThan(8); // the menu theme is scheduling notes on its own

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Menu'));
  await page.keyboard.press('Enter'); // Nuova partita
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Game'));
  const c = await oscillators(page);
  await page.waitForTimeout(2500);
  expect((await oscillators(page)) - c).toBeGreaterThan(8);
  expect(errors).toEqual([]);
});
