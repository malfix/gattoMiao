import Phaser from 'phaser';
import type { Cat } from '../core/cat';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import type { CollisionWorld } from '../core/world';
import { TEX } from '../render/placeholders';

const SHADOW_ALPHA = 0.35;

/** Renders a Cat: sprite + drop shadow on the surface beneath it. */
export class CatView {
  readonly sprite: Phaser.GameObjects.Image;
  readonly shadow: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    this.shadow = scene.add.image(0, 0, TEX.shadow).setAlpha(SHADOW_ALPHA);
    this.sprite = scene.add.image(0, 0, TEX.cat).setOrigin(0.5, 1);
  }

  sync(cat: Cat, world: CollisionWorld): void {
    const b = cat.body;
    const p = worldToScreen(b.x, b.y, b.z);
    this.sprite.setPosition(p.x, p.y + 2).setDepth(entityDepth(b.x, b.y, b.z, b.r));

    // Face left/right by the screen-space x of the facing direction; keep last when ~vertical.
    const sdx = cat.facingX - cat.facingY;
    if (Math.abs(sdx) > 0.2) this.sprite.setFlipX(sdx < 0);

    // Stretch when rising fast, squash when falling.
    const s = Phaser.Math.Clamp(b.vz / 30, -0.12, 0.15);
    this.sprite.setScale(1 - s * 0.6, 1 + s);

    const ground = world.surfaceBelow(b.x, b.y, b.z, b.r);
    if (ground === null) {
      this.shadow.setVisible(false);
    } else {
      const gp = worldToScreen(b.x, b.y, ground);
      const k = Phaser.Math.Clamp(1 - (b.z - ground) / 4, 0.4, 1);
      this.shadow
        .setVisible(true)
        .setPosition(gp.x, gp.y)
        .setScale(k * 0.9)
        .setAlpha(SHADOW_ALPHA * k)
        .setDepth(entityDepth(b.x, b.y, ground, b.r, 1));
    }
  }
}
