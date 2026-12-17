import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

const HALF = 0.3;
const FLOAT = 0.45;

/** The level's secret golden bell: floats and swings until picked up. */
export class Bell {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;
  collected = false;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    const p = worldToScreen(x, y, z + FLOAT);
    this.sprite = scene.add
      .image(p.x, p.y, ...tex(scene, TEX.bell))
      .setOrigin(0.5, 24 / 28)
      .setDepth(entityDepth(x, y, z, HALF, 5));
    pin(scene, this.sprite, x, y, z, { depth: () => entityDepth(x, y, z, HALF, 5) });
    this.hitbox = box(x - HALF, y - HALF, z, x + HALF, y + HALF, z + 0.9);
    scene.tweens.add({ targets: this.sprite, y: p.y - 5, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
    scene.tweens.add({ targets: this.sprite, angle: { from: -14, to: 14 }, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }

  collect(): void {
    if (this.collected) return;
    this.collected = true;
    this.scene.tweens.killTweensOf(this.sprite);
    this.scene.tweens.add({ targets: this.sprite, y: this.sprite.y - 30, scale: 1.6, alpha: 0, angle: 0, duration: 600, ease: 'Quad.Out', onComplete: () => this.sprite.destroy() });
  }
}
