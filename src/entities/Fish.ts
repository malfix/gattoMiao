import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

const PICKUP_HALF = 0.3;
const PICKUP_HEIGHT = 0.6;

/** A collectible fish floating just above a surface. */
export class Fish {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;
  collected = false;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    popIn = false,
  ) {
    this.hitbox = box(x - PICKUP_HALF, y - PICKUP_HALF, z, x + PICKUP_HALF, y + PICKUP_HALF, z + PICKUP_HEIGHT);
    const p = worldToScreen(x, y, z + 0.35);
    this.sprite = scene.add.image(p.x, p.y, ...tex(scene, TEX.fish)).setDepth(entityDepth(x, y, z, 0.2, 3));
    pin(scene, this.sprite, x, y, z, { depth: () => entityDepth(x, y, z, 0.2, 3) });
    scene.tweens.add({ targets: this.sprite, y: p.y - 5, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    if (popIn) {
      this.sprite.setScale(0);
      scene.tweens.add({ targets: this.sprite, scale: 1, duration: 250, ease: 'Back.Out' });
    }
  }

  collect(): void {
    if (this.collected) return;
    this.collected = true;
    this.scene.tweens.killTweensOf(this.sprite);
    this.scene.tweens.add({
      targets: this.sprite,
      y: this.sprite.y - 30,
      alpha: 0,
      scale: 1.6,
      duration: 300,
      onComplete: () => this.sprite.destroy(),
    });
  }
}
