import Phaser from 'phaser';
import { TILE_H, TILE_W, TILE_Z } from '../config';
import { generateOutdoorTextures, MUSHROOM_PX, OUT } from './outdoorTextures';

/**
 * Texture names used by entities and effects. World art (terrain, props, enemies) is drawn in
 * render/outdoorArt.ts as frames of the outdoor atlas: get them with `tex(scene, TEX.fish)`.
 * The effect textures (shadow, claw, spark, puff, ring, guide) are plain keys generated here.
 */
export const TEX = {
  ...OUT,
  shadow: 'shadow',
  claw: 'claw',
  spark: 'spark',
  puff: 'puff',
  ring: 'ring',
  guide: 'guide',
} as const;

/** Thickness in px of the cushion (bouncy mushroom) texture below its top's centre line. */
export const CUSHION_PX = MUSHROOM_PX;

/** Thickness in px of the moving-platform slab texture (= 0.25 world units). */
export const SLAB_PX = TILE_Z / 4;

export { aoKey, EDGES, rimKey } from './outdoorTextures';

/** Three claw slashes, 28x28. */
function drawClaw(g: Phaser.GameObjects.Graphics): void {
  g.lineStyle(3, 0xffffff, 1);
  for (let i = 0; i < 3; i++) g.lineBetween(4 + i * 8, 4, 10 + i * 8, 24);
}

/** Generates every texture. Call once in BootScene. */
export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generateOutdoorTextures(scene);
  const g = scene.make.graphics({}, false);

  g.fillStyle(0x000000, 1).fillEllipse(16, 8, 32, 16);
  g.generateTexture(TEX.shadow, 32, 16);

  g.clear();
  drawClaw(g);
  g.generateTexture(TEX.claw, 28, 28);

  g.clear();
  g.fillStyle(0xffffff).fillRect(0, 0, 6, 6);
  g.generateTexture(TEX.spark, 6, 6);

  // Soft round puff (dust): concentric discs with rising alpha.
  g.clear();
  for (let i = 0; i < 5; i++) g.fillStyle(0xffffff, 0.22).fillCircle(8, 8, 8 - i * 1.6);
  g.generateTexture(TEX.puff, 16, 16);

  // Flat ring seen in iso (double-jump shockwave).
  g.clear();
  g.lineStyle(3, 0xffffff, 0.9).strokeEllipse(24, 12, 44, 20);
  g.generateTexture(TEX.ring, 48, 24);

  // Landing target: tile outline.
  g.clear();
  {
    const V = Phaser.Math.Vector2;
    const d = [new V(TILE_W / 2, 0), new V(TILE_W, TILE_H / 2), new V(TILE_W / 2, TILE_H), new V(0, TILE_H / 2)];
    g.fillStyle(0xffffff, 0.14).fillPoints(d, true);
    g.lineStyle(2, 0xffffff, 0.7).strokePoints(d, true);
  }
  g.generateTexture(TEX.guide, TILE_W, TILE_H);

  g.destroy();
}
