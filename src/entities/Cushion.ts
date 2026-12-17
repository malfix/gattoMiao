import Phaser from 'phaser';
import { TILE_H } from '../config';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { tex } from '../render/outdoorTextures';
import { CUSHION_PX, TEX } from '../render/placeholders';

/** Inset from the cell edge: the cat must land on the cushion, not brush it. */
const INSET = 0.1;
/** The pillow is drawn this many px above the tile, so a cat standing on it looks sunk in. */
const LIFT = 6;

/** Bouncy cushion on top of a cell (the bounce itself is core/cushion.ts). */
export class Cushion {
  readonly sprite: Phaser.GameObjects.Image;
  /** Flat box whose maxZ is the surface the cat stands on. */
  readonly box: Box3;

  constructor(
    private scene: Phaser.Scene,
    cx: number,
    cy: number,
    readonly z: number,
  ) {
    this.box = box(cx + INSET, cy + INSET, z - 0.2, cx + 1 - INSET, cy + 1 - INSET, z);
    const c = worldToScreen(cx + 0.5, cy + 0.5, z);
    this.sprite = scene.add
      .image(c.x, c.y - LIFT, ...tex(scene, TEX.cushion))
      .setOrigin(0.5, TILE_H / 2 / (TILE_H + CUSHION_PX))
      .setDepth(entityDepth(cx + 0.5, cy + 0.5, z, 0.5, 2));
    pin(scene, this.sprite, cx + 0.5, cy + 0.5, z, { depth: () => entityDepth(cx + 0.5, cy + 0.5, z, 0.5, 2) });
  }

  /** Squash-and-stretch when bounced on. */
  squish(): void {
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setScale(1.15, 0.5);
    this.scene.tweens.add({ targets: this.sprite, scaleX: 1, scaleY: 1, duration: 420, ease: 'Elastic.Out' });
  }
}
