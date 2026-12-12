import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';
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

/** Size of the view in design units (what layout code should use instead of `scene.scale`). */
export const VIEW = { width: GAME_WIDTH, height: GAME_HEIGHT } as const;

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
