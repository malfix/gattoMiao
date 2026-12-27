import type { Page } from '@playwright/test';
import { expect, test } from './base';
import { catState, openGame, sim, teleport, waitGrounded } from './helpers';

/* eslint-disable @typescript-eslint/no-explicit-any */
const life = <T>(page: Page, get: (l: any, s: any) => T): Promise<T> =>
  page.evaluate((src) => {
    const s = (window as any).__gatto.scene;
    return (0, eval)(`(${src})`)(s.life, s);
  }, get.toString());
const met = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.friends') ?? '[]') as string[]);

test('a meow wakes Granny Honey, who is invited for good', async ({ page }) => {
  const errors = await openGame(page);
  await teleport(page, 4.2, 9.6, 1);
  await waitGrounded(page);
  await sim(page, 0.2);
  expect(await life(page, (l) => [l.friend.asleep, l.friend.line])).toEqual([true, 'ask']);
  await page.keyboard.press('KeyL');
  await sim(page, 0.2);
  expect(await life(page, (l) => [l.friend.asleep, l.friend.line])).toEqual([false, 'thanks']);
  expect(await met(page)).toEqual(['miele']);
  await openGame(page);
  await teleport(page, 4.2, 9.6, 1);
  await sim(page, 0.3);
  expect(await life(page, (l) => l.friend.line)).toBe('bye');
  expect(errors).toEqual([]);
});

test('a vase pushed off the cliff gives the toy mouse back to Biscuit', async ({ page }) => {
  await openGame(page, 'Game', '&level=level4');
  await teleport(page, 3.5, 2.7, 5);
  await waitGrounded(page);
  await page.evaluate(() => Object.assign((window as any).__gatto.scene.cat, { facingX: 0, facingY: 1 }));
  await page.keyboard.press('KeyJ');
  await sim(page, 1.5);
  expect(await life(page, (l) => [l.vases[0].state.mode, l.lost?.taken])).toEqual(['gone', false]);
  await teleport(page, 3.5, 4.5, 1);
  await sim(page, 0.3);
  expect(await life(page, (l) => l.favour.item)).toBe(true);
  expect(await met(page)).toEqual([]);
  await teleport(page, 4.6, 7.5, 1);
  await sim(page, 0.3);
  expect(await met(page)).toEqual(['biscotto']);
  // The vase is back in its place, empty.
  await sim(page, 9);
  expect(await life(page, (l) => [l.vases[0].state.mode, l.vases[0].full])).toEqual(['rest', false]);
});

test('a vase on a pressure plate keeps the bridge up', async ({ page }) => {
  await openGame(page, 'Game', '&level=level12');
  for (const x of [1.6, 2.6]) {
    await teleport(page, x, 8.5, 1);
    await waitGrounded(page);
    await page.evaluate(() => Object.assign((window as any).__gatto.scene.cat, { facingX: 1, facingY: 0 }));
    await page.keyboard.press('KeyJ');
    await sim(page, 0.6);
  }
  await teleport(page, 1.5, 6.5, 1);
  await sim(page, 15);
  expect(await life(page, (l, s) => [l.vases[0].state.x, s.levers.some((v: any) => v.plateTime !== null && v.pulled)])).toEqual([4.5, true]);
});

test('the yarn ball leaves a bridge that holds the cat', async ({ page }) => {
  await openGame(page, 'Game', '&level=level16');
  await teleport(page, 5.5, 9.5, 1);
  await sim(page, 1);
  await teleport(page, 7.5, 9.5, 1.2);
  await waitGrounded(page);
  expect((await catState(page)).z).toBeCloseTo(1, 2);
});

test('as a shadow the cat walks through a crab unharmed, and only then', async ({ page }) => {
  await openGame(page, 'Game', '&level=level41');
  const onCrab = async () => {
    await page.evaluate(() => {
      const s = (window as any).__gatto.scene;
      const r = s.roombas.find((e: any) => e.type === 'granchio');
      (window as any).__gatto.teleport(r.x, r.y, 1);
    });
    await sim(page, 0.1);
    return life(page, (_l, s) => s.hits);
  };
  await teleport(page, 3.5, 8.5, 1);
  await sim(page, 0.1);
  expect(await life(page, (l) => l.power?.kind)).toBe('ombra');
  expect(await onCrab()).toBe(0);
  await life(page, (l) => l.endPower());
  expect(await onCrab()).toBe(1);
});

test('the firefly lights every bridge, whatever the view; it goes out with time', async ({ page }) => {
  await openGame(page, 'Game', '&level=level30');
  const lit = () => life(page, (_l, s) => s.lightBridges.map((b: any) => b.lit));
  expect(new Set(await lit())).toContain(false);
  await teleport(page, 1.5, 4.5, 1);
  await sim(page, 0.2);
  expect(new Set(await lit())).toEqual(new Set([true]));
  await teleport(page, 0.5, 2.5, 1);
  await sim(page, 14.5);
  expect(new Set(await lit())).toContain(false);
});

test('the party shows who is coming and where to find the others', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gattoMiao.friends', '["miele"]'));
  const errors = await openGame(page, 'Menu', '&menu');
  await page.evaluate(() => (window as any).__game.scene.getScene('Menu').scene.start('Friends'));
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Friends'));
  const text = () => page.evaluate(() => (window as any).__game.scene.getScene('Friends').info.text as string);
  const seen: string[] = [];
  for (let i = 0; i < 10; i++) {
    seen.push(await text());
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(60);
  }
  expect(seen.filter((s) => s.startsWith('???'))).toHaveLength(9);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Menu'));
  expect(errors).toEqual([]);
});
