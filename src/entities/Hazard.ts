import Phaser from 'phaser';
import { TILE_H } from '../config';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import type { HazardType } from '../level/schema';
import { TEX } from '../render/placeholders';

/** Inset from the cell edge, so brushing the border does not hurt. */
const INSET = 0.15;
const HEIGHT: Record<HazardType, number> = { spikes: 0.35, water: 0.15 };

/** Static trap covering the top of one cell. */
export class Hazard {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;

  constructor(
    scene: Phaser.Scene,
    readonly type: HazardType,
    cx: number,
    cy: number,
    readonly z: number,
  ) {
    this.hitbox = box(cx + INSET, cy + INSET, z, cx + 1 - INSET, cy + 1 - INSET, z + HEIGHT[type]);
    const top = worldToScreen(cx, cy, z);
    const depth = entityDepth(cx + 0.5, cy + 0.5, z, 0.5, type === 'water' ? 0 : 3);
    if (type === 'spikes') {
      const extra = 14; // spike tips drawn above the tile diamond
      this.sprite = scene.add
        .image(top.x, top.y, TEX.spikes)
        .setOrigin(0.5, extra / (TILE_H + extra))
        .setDepth(depth);
    } else {
      this.sprite = scene.add.image(top.x, top.y, TEX.water).setOrigin(0.5, 0).setDepth(depth);
      scene.tweens.add({ targets: this.sprite, alpha: 0.7, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    }
  }
}
