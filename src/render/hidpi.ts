import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
import { insetInView, viewWidthFor } from '../core/viewSize';
import { isTouchDevice } from '../systems/touchInput';
import { LOW_QUALITY } from './quality';

/**
 * HiDPI ("Retina") rendering. The game is designed on a GAME_WIDTH × GAME_HEIGHT grid; on a
 * high-density screen the canvas gets DPR times more pixels, every camera is zoomed by DPR, texts
 * are rasterised at DPR and the procedural art is drawn at DPR (see outdoorTextures.addFrame), so
 * the picture is sharp instead of an upscaled low-res frame. Layout code keeps using design units.
 *
 * Capped at 2: a 3× phone would draw 2.25× more pixels than 2× for a difference hard to see.
 */
export const DPR = typeof window !== 'undefined' && !LOW_QUALITY && (window.devicePixelRatio || 1) >= 1.5 && hasHardwareWebGL() ? 2 : 1;

/**
 * The high-res atlas frames rely on the WebGL batcher (see outdoorTextures.addFrame), and 4× the
 * pixels is only affordable on a GPU: a software WebGL (SwiftShader, llvmpipe) stays at 1×.
 */
function hasHardwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return false;
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return !/swiftshader|llvmpipe|software/i.test(renderer);
  } catch {
    return false;
  }
}

/**
 * Size of the view in design units (what layout code should use instead of `scene.scale`).
 * On touch screens the width follows the shape of the screen (see core/viewSize.ts), so read it in
 * create(), not at import time. `left` / `right`: strips under a notch, to keep controls out of.
 */
export const VIEW = { width: GAME_WIDTH, height: GAME_HEIGHT, left: 0, right: 0 };

/** Screen insets (notch, rounded corners) in CSS px. */
function safeInsets(): { left: number; right: number } {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
  document.body.appendChild(probe);
  const s = getComputedStyle(probe);
  const out = { left: parseFloat(s.paddingLeft) || 0, right: parseFloat(s.paddingRight) || 0 };
  probe.remove();
  return out;
}

/** Fits VIEW to a touch screen held in landscape; true if anything changed. */
export function updateView(): boolean {
  const w = window.innerWidth;
  const h = window.innerHeight;
  // In portrait the "turn the phone" notice covers the game: wait for landscape.
  if (!isTouchDevice() || w < h) return false;
  const width = viewWidthFor(w, h);
  const inset = safeInsets();
  const left = insetInView(inset.left, w, h, width);
  const right = insetInView(inset.right, w, h, width);
  if (width === VIEW.width && left === VIEW.left && right === VIEW.right) return false;
  Object.assign(VIEW, { width, left, right });
  return true;
}
if (typeof window !== 'undefined') updateView();

const prepared = new WeakSet<Phaser.Scene>();

/** Call first thing in every scene's create(): zooms the main camera and sharpens texts. */
export function setupView(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(DPR).centerOn(VIEW.width / 2, VIEW.height / 2);
  if (DPR === 1 || prepared.has(scene)) return;
  prepared.add(scene);
  // Scene events outlive restarts, so register once per scene.
  scene.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, (obj: Phaser.GameObjects.GameObject) => {
    if (obj instanceof Phaser.GameObjects.Text) obj.setResolution(DPR);
  });
}
