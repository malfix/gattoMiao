import Phaser from 'phaser';
import type { Mood } from '../level/schema';
import { LOW_QUALITY } from './quality';
import { THEME } from './cartoon/theme';
import { DRAWN } from './style';

const IRIS_COLOR = 0x1d1a24;
const IRIS_OPEN_RADIUS = 520;
const IRIS_SEGMENTS = 48;
/** Outer radius of the ring, px: far beyond any view. */
const IRIS_OUTER = 3000;

/**
 * Iris transition centred on a sprite (the cat): opens at the start of a level, closes at the end.
 * Drawn as a ring of triangles from the hole outwards (very thick lines are not drawn in WebGL).
 */
export function iris(scene: Phaser.Scene, target: Phaser.GameObjects.Image, opening: boolean): void {
  const g = scene.add.graphics().setDepth(2e7);
  const state = { r: opening ? 0 : IRIS_OPEN_RADIUS };
  const draw = () => {
    const cx = target.x;
    const cy = target.y - 12;
    const r = state.r;
    const R = IRIS_OUTER;
    g.clear().fillStyle(IRIS_COLOR, 1);
    for (let i = 0; i < IRIS_SEGMENTS; i++) {
      const a0 = (i / IRIS_SEGMENTS) * Math.PI * 2;
      const a1 = ((i + 1) / IRIS_SEGMENTS) * Math.PI * 2;
      const [c0, s0, c1, s1] = [Math.cos(a0), Math.sin(a0), Math.cos(a1), Math.sin(a1)];
      g.fillTriangle(cx + c0 * r, cy + s0 * r, cx + c0 * R, cy + s0 * R, cx + c1 * R, cy + s1 * R);
      g.fillTriangle(cx + c0 * r, cy + s0 * r, cx + c1 * R, cy + s1 * R, cx + c1 * r, cy + s1 * r);
    }
  };
  draw();
  scene.tweens.add({
    targets: state,
    r: opening ? IRIS_OPEN_RADIUS : 0,
    duration: opening ? 650 : 600,
    ease: opening ? 'Quad.In' : 'Quad.Out',
    onUpdate: draw,
    onComplete: () => opening && g.destroy(),
  });
}

/** Colour of each mood's wash. */
const MOOD_COLOR: Record<Mood, number> = {
  alba: 0xffe0d0,
  tramonto: 0xffc890,
  nuvole: 0xc8d0d8,
  gelo: 0xd4e6ff,
  autunno: 0xffdcb0,
  sera: 0xd8ccff,
  lanterne: 0xbcc4f4,
};

/** Colour wash for a level's light: one screen-sized quad, multiply blend, above the world. */
export function applyMood(scene: Phaser.Scene, mood: Mood | null): void {
  if (!mood || LOW_QUALITY) return;
  scene.add
    .rectangle(0, 0, 8000, 8000, DRAWN ? THEME.mood(MOOD_COLOR[mood]) : MOOD_COLOR[mood], 1)
    .setScrollFactor(0)
    .setDepth(1.5e7)
    .setBlendMode(Phaser.BlendModes.MULTIPLY);
}
