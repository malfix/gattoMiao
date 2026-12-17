import Phaser from 'phaser';
import { blockDepth } from '../core/depth';
import { cellTopCorner } from '../core/iso';
import { pin } from '../render/relayout';
import { TIDE_FLOODS, tideLevel } from '../core/mechanics';
import type { Level } from '../level/loader';
import type { TideDef } from '../level/schema';
import { WATER_FRAMES } from '../render/waterArt';
import { tex, waterKey } from '../render/outdoorTextures';

/** Water rising over every cell of height 1 (core/mechanics.ts tideLevel), drawn as water tiles fading in. */
export class Tide {
  private tiles: Phaser.GameObjects.Image[] = [];
  private frame = -1;
  level = 0;

  constructor(
    scene: Phaser.Scene,
    lv: Level,
    readonly def: TideDef,
  ) {
    for (let y = 0; y < lv.depth; y++)
      for (let x = 0; x < lv.width; x++) {
        if (lv.heights[y]![x] !== TIDE_FLOODS) continue;
        const p = cellTopCorner(x, y, TIDE_FLOODS + 0.12);
        const depth = () => blockDepth(x, y, TIDE_FLOODS - 1) + 0.7;
        const img = scene.add.image(p.x, p.y, ...tex(scene, waterKey(0, true))).setOrigin(0.5, 0).setDepth(depth()).setAlpha(0);
        this.tiles.push(pin(scene, img, x + 0.5, y + 0.5, TIDE_FLOODS, { depth }));
      }
  }

  /** t: level clock. Returns the flood factor 0..1. */
  update(t: number): number {
    this.level = tideLevel(this.def, t);
    const f = Math.floor(t * 8) % WATER_FRAMES;
    const alpha = Math.min(0.85, this.level * 0.9);
    for (const img of this.tiles) {
      img.setAlpha(alpha).setVisible(alpha > 0.01);
      if (f !== this.frame) img.setFrame(waterKey(f, true));
    }
    this.frame = f;
    return this.level;
  }
}
