import Phaser from 'phaser';
import { box } from '../core/aabb';
import { boxDepthNear, entityDepth } from '../core/depth';
import { cellTopCorner, worldToScreen } from '../core/iso';
import { pin } from '../render/relayout';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import type { BreakableDef } from '../level/schema';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

/** Edge length of a breakable crate, in tiles. */
export const CRATE_SIZE = 0.7;

/** A crate that blocks movement until scratched. */
export class Breakable {
  readonly solid: Solid;
  readonly sprite: Phaser.GameObjects.Image;
  broken = false;
  /** Centre of the crate's base. */
  readonly x: number;
  readonly y: number;
  readonly z: number;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    readonly def: BreakableDef,
    surfaceZ: number,
  ) {
    const m = (1 - CRATE_SIZE) / 2;
    this.x = def.x + 0.5;
    this.y = def.y + 0.5;
    this.z = def.z ?? surfaceZ;
    this.solid = world.addSolid(makeSolid(box(def.x + m, def.y + m, this.z, def.x + 1 - m, def.y + 1 - m, this.z + CRATE_SIZE)));
    // The unit-cube texture scaled down projects exactly onto the smaller box (projection is linear).
    const top = cellTopCorner(def.x, def.y, this.z + CRATE_SIZE, CRATE_SIZE);
    this.sprite = scene.add
      .image(top.x, top.y, ...tex(scene, TEX.crate))
      .setOrigin(0.5, 0)
      .setScale(CRATE_SIZE)
      .setDepth(entityDepth(this.x, this.y, this.z, CRATE_SIZE / 2, 4));
    pin(scene, this.sprite, this.x, this.y, this.z, { depth: () => entityDepth(this.x, this.y, this.z, CRATE_SIZE / 2, 4) });
  }

  /** Keeps the crate in front of a cat standing behind it. */
  sortAgainst(cat: { x: number; y: number; z: number; r: number }, catDepth: number): void {
    if (this.broken) return;
    const own = entityDepth(this.x, this.y, this.z, CRATE_SIZE / 2, 4);
    this.sprite.setDepth(boxDepthNear(own, { x: this.x, y: this.y, r: CRATE_SIZE / 2, z: this.z, top: this.z + CRATE_SIZE }, cat, catDepth));
  }

  break(): void {
    if (this.broken) return;
    this.broken = true;
    this.world.removeSolid(this.solid);
    const c = worldToScreen(this.x, this.y, this.z + CRATE_SIZE / 2);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const shard = this.scene.add
        .image(c.x, c.y, TEX.spark)
        .setTint(0xd9a05b)
        .setDepth(this.sprite.depth + 1);
      this.scene.tweens.add({
        targets: shard,
        x: c.x + Math.cos(a) * 26,
        y: c.y + Math.sin(a) * 14 - 10,
        alpha: 0,
        angle: 180,
        duration: 350,
        onComplete: () => shard.destroy(),
      });
    }
    this.sprite.destroy();
  }
}
