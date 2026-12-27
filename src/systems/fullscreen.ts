import type Phaser from 'phaser';
import { t } from '../core/i18n';
import { DPR, updateView, VIEW } from '../render/hidpi';
import { isTouchDevice } from './touchInput';

/**
 * Full screen on phones: hides the browser bars (Fullscreen API) and widens the view to the shape
 * of the screen. iPhone browsers without that API get a hint to add the game to the Home screen,
 * where it runs without bars.
 */
type LockableOrientation = ScreenOrientation & { lock?(o: string): Promise<void> };

export const canFullscreen = (): boolean => typeof document !== 'undefined' && document.fullscreenEnabled === true;
export const isFullscreen = (): boolean => !!document.fullscreenElement;
const isInstalled = (): boolean =>
  window.matchMedia?.('(display-mode: standalone), (display-mode: fullscreen)').matches || (navigator as { standalone?: boolean }).standalone === true;

/** Must run inside a pointerup / touchend / click / key handler: browsers refuse it otherwise. */
export async function enterFullscreen(): Promise<void> {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    await (screen.orientation as LockableOrientation | undefined)?.lock?.('landscape');
  } catch {
    // Refused, or no orientation lock on this device: play on as is.
  }
}

export function toggleFullscreen(): void {
  if (isFullscreen()) void document.exitFullscreen().catch(() => undefined);
  else void enterFullscreen();
}

/** Text for phones that can only go full screen from the Home screen, or '' when not needed. */
export const installHint = (): string => (isTouchDevice() && !canFullscreen() && !isInstalled() ? t('menu.installHint') : '');

/** Goes full screen at the first touch (only once: leaving it is the player's choice). */
function fullscreenOnFirstTouch(): void {
  if (!isTouchDevice() || !canFullscreen() || isInstalled()) return;
  const go = (e: PointerEvent) => {
    if (e.pointerType !== 'touch') return;
    window.removeEventListener('pointerup', go);
    if (!isFullscreen()) void enterFullscreen();
  };
  window.addEventListener('pointerup', go);
}

/** Scenes that can be laid out again from scratch without losing anything. */
const REBUILDABLE = ['Menu', 'LevelSelect', 'Options', 'CatSelect', 'Stats', 'Settings', 'Gallery', 'Map', 'Album', 'Daily', 'Style', 'Friends'];

/** Keeps the view as wide as the screen while the browser bars come and go. */
function followScreen(game: Phaser.Game): void {
  let timer = 0;
  const apply = () => {
    if (!updateView()) return;
    game.scale.setGameSize(VIEW.width * DPR, VIEW.height * DPR);
    for (const s of game.scene.getScenes(true)) if (REBUILDABLE.includes(s.scene.key)) s.scene.restart();
      else if (s.scene.key === 'Win' || s.scene.key === 'GameOver') s.cameras.main.centerOn(VIEW.width / 2, VIEW.height / 2);
    // Game and Hud lay themselves out again (Game also while paused).
    game.events.emit(VIEW_CHANGED);
  };
  window.addEventListener('resize', () => {
    window.clearTimeout(timer);
    timer = window.setTimeout(apply, 150);
  });
}

/** Game event: the view has a new width. */
export const VIEW_CHANGED = 'gattoMiao.viewChanged';

export function setupFullscreen(game: Phaser.Game): void {
  if (!isTouchDevice()) return;
  fullscreenOnFirstTouch();
  followScreen(game);
}
