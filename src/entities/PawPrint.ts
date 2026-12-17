import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

/** A hidden golden paw print: glints on the ground until picked up. */
export class PawPrint {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;
  collected = false;

  constructor(
    private scene: Phaser.Scene,
    readonly index: number,
    x: number,
    y: number,
    z: number,
  ) {
    const p = worldToScreen(x, y, z);
    this.sprite = scene.add.image(p.x, p.y - 6, ...tex(scene, TEX.paw)).setDepth(entityDepth(x, y, z, 0.3, 3));
    pin(scene, this.sprite, x, y, z, { depth: () => entityDepth(x, y, z, 0.3, 3) });
    this.hitbox = box(x - 0.35, y - 0.35, z, x + 0.35, y + 0.35, z + 0.6);
    scene.tweens.add({ targets: this.sprite, y: p.y - 10, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    scene.tweens.add({ targets: this.sprite, alpha: { from: 0.75, to: 1 }, duration: 600, yoyo: true, repeat: -1 });
  }

  collect(): void {
    if (this.collected) return;
    this.collected = true;
    this.scene.tweens.killTweensOf(this.sprite);
    this.scene.tweens.add({ targets: this.sprite, y: this.sprite.y - 24, scale: 1.8, alpha: 0, duration: 500, onComplete: () => this.sprite.destroy() });
  }
}
