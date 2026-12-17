import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

/** The kennel: locked until enough fish are collected. */
export class Exit {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    open: boolean,
  ) {
    this.hitbox = box(x - 0.45, y - 0.45, z, x + 0.45, y + 0.45, z + 1);
    const p = worldToScreen(x, y, z);
    this.sprite = scene.add
      .image(p.x, p.y + 8, ...tex(scene, open ? TEX.kennelOpen : TEX.kennelLocked))
      .setOrigin(0.5, 1)
      .setDepth(entityDepth(x, y, z, 0.45, 2));
    pin(scene, this.sprite, x, y, z, { depth: () => entityDepth(x, y, z, 0.45, 2) });
  }

  open(): void {
    this.sprite.setTexture(...tex(this.scene, TEX.kennelOpen));
    this.scene.tweens.add({ targets: this.sprite, scaleY: 1.15, duration: 150, yoyo: true, repeat: 1 });
  }
}
