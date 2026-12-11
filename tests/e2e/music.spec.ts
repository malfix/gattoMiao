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
  // The theme keeps scheduling notes on its own (no fixed time window: robust on a slow machine).
  const notesAfter = (from: number) => page.waitForFunction((n) => (window as any).__osc - n > 8, from, { timeout: 10_000 });
  await notesAfter(await oscillators(page));

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Menu'));
  await page.keyboard.press('Enter'); // Nuova partita
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Game'));
  await notesAfter(await oscillators(page));
  expect(errors).toEqual([]);
});

test('every theme renders without clipping and with the melody on top of the mix', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  const db = (x: number) => 20 * Math.log10(Math.max(x, 1e-9));
  for (const id of ['menu', 'level1', 'level2', 'level3', 'level4']) {
    const r = await page.evaluate(async (id) => {
      const m = (window as any).__music;
      const [mix, lead, bass, arp] = await Promise.all([m.render(id, 8), m.render(id, 8, 'lead'), m.render(id, 8, 'bass'), m.render(id, 8, 'arp')]);
      return { peak: mix.peak as number, lead: lead.rms as number, bass: bass.rms as number, arp: arp.rms as number };
    }, id);
    expect(db(r.peak), `${id} peak`).toBeLessThan(-6);
    expect(db(r.lead), `${id} lead vs bass`).toBeGreaterThan(db(r.bass) - 2);
    expect(db(r.arp), `${id} arp audible`).toBeGreaterThan(db(r.lead) - 12);
  }
});
