import { expect, test, type Page } from './base';
import { openGame, sim, waitGrounded, catState } from './helpers';

const active = (page: Page, scene: string) => page.waitForFunction((s) => (window as any).__game?.scene.isActive(s) === true, scene);
const saved = (page: Page) => page.evaluate(() => localStorage.getItem('gattoMiao.style'));
/** Fill of the water: tells which style is on screen. */
const waterPixel = (page: Page) =>
  page.evaluate(() => {
    const c = (window as any).__game.textures.get('water-rect-0').getSourceImage() as HTMLCanvasElement;
    return [...c.getContext('2d')!.getImageData(20, 10, 1, 1).data].slice(0, 3);
  });
const CARTOON_WATER = [0x25, 0xb4, 0xe8];
const PASTEL_WATER = [0x97, 0xd6, 0xe3];
const COMIC_WATER = [0x2f, 0x7f, 0xc4];

test('the style screen switches to cartoon and back, and the choice survives a reload', async ({ page }) => {
  const errors = await openGame(page, 'Menu', '&menu');
  expect(await waterPixel(page)).not.toEqual(CARTOON_WATER);
  await page.evaluate(() => (window as any).__game.scene.getScene('Menu').scene.start('Style'));
  await active(page, 'Style');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'test-results/style.png' });
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  await Promise.all([page.waitForEvent('load'), page.keyboard.press('Enter')]);
  await active(page, 'Menu');
  expect(await saved(page)).toBe('cartoon');
  expect(await waterPixel(page)).toEqual(CARTOON_WATER);
  await page.reload();
  await active(page, 'Menu');
  expect(await waterPixel(page)).toEqual(CARTOON_WATER);
  expect(errors).toEqual([]);
});

test('a first visit asks for the style once', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#game canvas')).toBeVisible();
  await page.waitForTimeout(2500);
  expect(await saved(page)).toBeNull();
  await page.keyboard.press('Enter'); // the current style is preselected
  await expect.poll(() => saved(page)).toBe('classic');
});

test('the cartoon style changes the drawing, not the physics', async ({ page }) => {
  const run = async () => {
    await waitGrounded(page);
    await page.keyboard.down('d');
    await sim(page, 0.5);
    await page.keyboard.up('d');
    return catState(page);
  };
  await openGame(page);
  const classic = await run();
  await page.evaluate(() => localStorage.setItem('gattoMiao.style', 'cartoon'));
  const errors = await openGame(page);
  expect(await waterPixel(page)).toEqual(CARTOON_WATER);
  const cartoon = await run();
  expect(cartoon.x).toBeCloseTo(classic.x, 1);
  expect(cartoon.y).toBeCloseTo(classic.y, 1);
  expect(errors).toEqual([]);
});

for (const [style, water] of [['pastel', PASTEL_WATER], ['comic', COMIC_WATER]] as const)
  test(`the ${style} style plays a level without errors`, async ({ page }) => {
    await page.addInitScript((s) => localStorage.setItem('gattoMiao.style', s), style);
    const errors = await openGame(page);
    await waitGrounded(page);
    expect(await waterPixel(page)).toEqual(water);
    expect(errors).toEqual([]);
  });

test('the four styles are laid out in two rows: down and right reach the last one', async ({ page }) => {
  await openGame(page, 'Menu', '&menu');
  await page.evaluate(() => (window as any).__game.scene.getScene('Menu').scene.start('Style'));
  await active(page, 'Style');
  await page.waitForTimeout(400);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(100);
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  await Promise.all([page.waitForEvent('load'), page.keyboard.press('Enter')]);
  await active(page, 'Menu');
  expect(await saved(page)).toBe('comic');
});

test('comic: own font, score boxes, and a balloon instead of the text when hurt', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gattoMiao.style', 'comic'));
  const errors = await openGame(page);
  await waitGrounded(page);
  expect(await page.evaluate(() => [...document.fonts].some((f) => f.family.includes('Bangers') && f.status === 'loaded'))).toBe(true);
  const said = await page.evaluate(async () => {
    const s = (window as any).__gatto.scene;
    s.hurt();
    await new Promise((r) => setTimeout(r, 300));
    const box = s.balloon?.box;
    return { text: box?.list[1].text, dx: Math.abs(box.x - s.catView.sprite.x), panels: s.scene.get('Hud').panelKey };
  });
  expect(said.text).toMatch(/^(MIAO|MEOW)!$/);
  expect(said.dx).toBeLessThan(40);
  expect(said.panels).not.toBe('');
  await page.waitForTimeout(1600);
  expect(await page.evaluate(() => (window as any).__gatto.scene.balloon.box.active)).toBe(false);
  expect(errors).toEqual([]);
});
