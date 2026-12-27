import { expect, test, type Page } from './base';
import { catState, openGame, sim, teleport, waitGrounded, press } from './helpers';

/** Installs a fake standard-mapping Xbox pad behind navigator.getGamepads(). */
async function installFakePad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const pad = {
      id: 'Fake Xbox Controller (STANDARD GAMEPAD)',
      index: 0,
      connected: true,
      mapping: 'standard',
      timestamp: performance.now(),
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad], configurable: true });
    (window as unknown as { __fakePad: typeof pad }).__fakePad = pad;
  });
}

async function setButton(page: Page, index: number, down: boolean): Promise<void> {
  await page.evaluate(
    ([i, d]) => {
      const pad = (window as any).__fakePad;
      pad.buttons[i] = { pressed: d, touched: d, value: d ? 1 : 0 };
      pad.timestamp = performance.now();
    },
    [index, down] as const,
  );
}

async function tap(page: Page, index: number): Promise<void> {
  await setButton(page, index, true);
  await page.waitForTimeout(80);
  await setButton(page, index, false);
  await page.waitForTimeout(80);
}

const stored = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('gattoMiao.padBindings') ?? 'null'));

const A = 0;
const Y = 3;
/** Rows of the controls screen: 10 keyboard actions + reset, then 6 gamepad actions + reset. */
const FIRST_PAD_ROW = 12;
const RESET_PAD_ROW = 19;

/** Moves the options cursor down `n` rows (pausing between presses: Phaser drops repeats within a frame). */
async function down(page: Page, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await press(page, 'ArrowDown');
  }
}

test('remaps jump from the options screen and the game uses it', async ({ page }) => {
  await installFakePad(page);
  const errors = await openGame(page, 'Menu', '&menu');

  await page.keyboard.press('o');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Options'));
  await page.waitForTimeout(100); // let Phaser pick up the pad

  await down(page, FIRST_PAD_ROW);
  await tap(page, A); // gamepad Salto → listen
  await tap(page, Y); // bind it to Y
  await page.screenshot({ path: 'test-results/options-remap.png' });
  expect(await stored(page)).toMatchObject({ jump: [Y], scratch: [2] }); // Y was free: A is now unbound

  await page.keyboard.press('Escape');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Menu'));

  // Reload straight into the game: bindings come back from localStorage.
  await openGame(page);
  await teleport(page, 2.5, 10.5, 1);
  const start = await waitGrounded(page);

  // Phaser reads the pad once per (real) frame; the press is then consumed by simulated steps.
  await setButton(page, A, true); // A is unbound now: no jump
  await page.waitForTimeout(50);
  await sim(page, 0.15);
  await setButton(page, A, false);
  await page.waitForTimeout(50);
  await sim(page, 0.3);
  expect((await catState(page)).z).toBeCloseTo(start.z, 3);

  await setButton(page, Y, true);
  await page.waitForTimeout(50);
  await sim(page, 0.15);
  expect((await catState(page)).z).toBeGreaterThan(start.z + 0.3);
  await setButton(page, Y, false);
  expect(errors).toEqual([]);
});

test('reset restores the default buttons', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('gattoMiao.padBindings', '{"jump":[3],"dash":[1,5],"scratch":[0],"pause":[9]}'));
  await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('o');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Options'));
  await down(page, RESET_PAD_ROW); // → "Ripristina gamepad"
  await page.keyboard.press('Enter');
  // Phaser handles key events on its next frame: wait instead of reading right away.
  await page.waitForFunction(() => localStorage.getItem('gattoMiao.padBindings')?.includes('"jump":[0]'));
  expect(await stored(page)).toEqual({ jump: [0], dash: [1], scratch: [2], meow: [3], rotateLeft: [4], rotateRight: [5], pause: [9] });
});

test('without a gamepad the options screen explains why it cannot remap', async ({ page }) => {
  const errors = await openGame(page, 'Menu', '&menu');
  await page.keyboard.press('o');
  await page.waitForFunction(() => (window as any).__game.scene.isActive('Options'));
  await down(page, FIRST_PAD_ROW);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() =>
    ((window as any).__game.scene.getScene('Options').status.text as string).includes('Collega un gamepad'),
  );
  expect(await stored(page)).toBeNull();
  expect(errors).toEqual([]);
});
