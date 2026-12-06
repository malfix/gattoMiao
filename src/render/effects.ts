import Phaser from 'phaser';
import type { Box3 } from '../core/aabb';
import { worldToScreen } from '../core/iso';
import { TEX } from './placeholders';

/** Brief claw-slash mark over a scratch hitbox. */
export function scratchFx(scene: Phaser.Scene, hb: Box3, depth: number, flip: boolean): void {
  const p = worldToScreen((hb.minX + hb.maxX) / 2, (hb.minY + hb.maxY) / 2, hb.minZ + 0.35);
  const claw = scene.add.image(p.x, p.y, TEX.claw).setDepth(depth).setFlipX(flip).setScale(0.6).setAlpha(0.95);
  scene.tweens.add({ targets: claw, scale: 1.1, alpha: 0, duration: 160, onComplete: () => claw.destroy() });
}

/** Fading copy of a sprite, used as a dash trail. */
export function afterimage(scene: Phaser.Scene, src: Phaser.GameObjects.Image): void {
  const ghost = scene.add
    .image(src.x, src.y, src.texture.key)
    .setOrigin(src.originX, src.originY)
    .setFlipX(src.flipX)
    .setScale(src.scaleX, src.scaleY)
    .setDepth(src.depth - 0.5)
    .setTintFill(0x9fdcff)
    .setAlpha(0.45);
  scene.tweens.add({ targets: ghost, alpha: 0, duration: 200, onComplete: () => ghost.destroy() });
}
