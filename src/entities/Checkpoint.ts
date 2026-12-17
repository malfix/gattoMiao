import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

/** Food bowl: touching it sets the respawn point. */
export class Checkpoint {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;
  active = false;

  constructor(
    private scene: Phaser.Scene,
    readonly id: number,
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    this.hitbox = box(x - 0.4, y - 0.4, z, x + 0.4, y + 0.4, z + 0.8);
    const p = worldToScreen(x, y, z);
    this.sprite = scene.add.image(p.x, p.y + 4, ...tex(scene, TEX.bowl)).setOrigin(0.5, 1).setDepth(entityDepth(x, y, z, 0.3, 3));
    pin(scene, this.sprite, x, y, z, { depth: () => entityDepth(x, y, z, 0.3, 3) });
  }

  activate(): void {
    this.active = true;
    this.sprite.setTexture(...tex(this.scene, TEX.bowlActive));
    this.scene.tweens.add({ targets: this.sprite, scale: 1.4, duration: 120, yoyo: true });
  }

  deactivate(): void {
    this.active = false;
    this.sprite.setTexture(...tex(this.scene, TEX.bowl));
  }
}
