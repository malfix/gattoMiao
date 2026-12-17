import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { cellTopCorner } from '../core/iso';
import { pin } from '../render/relayout';
import type { HazardType, Material } from '../level/schema';
import { isGrassy } from '../render/outdoorArt';
import { HAZARD_ORIGIN_Y, tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

/** Inset from the cell edge, so brushing the border does not hurt. */
const INSET = 0.15;
const HEIGHT: Record<HazardType, number> = { spikes: 0.35, water: 0.15 };

/**
 * Static trap covering the top of one cell. Spikes look like brambles on grassy ground and like
 * thistles on stone or sand; the water trap is a mud puddle (deep water is the void itself).
 */
export class Hazard {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;

  constructor(
    scene: Phaser.Scene,
    readonly type: HazardType,
    cx: number,
    cy: number,
    readonly z: number,
    material: Material,
  ) {
    this.hitbox = box(cx + INSET, cy + INSET, z, cx + 1 - INSET, cy + 1 - INSET, z + HEIGHT[type]);
    const top = cellTopCorner(cx, cy, z);
    const depthOf = () => entityDepth(cx + 0.5, cy + 0.5, z, 0.5, type === 'water' ? 0 : 3);
    const key = type === 'water' ? TEX.mud : isGrassy(material) ? TEX.brambles : TEX.thistles;
    this.sprite = scene.add.image(top.x, top.y, ...tex(scene, key)).setOrigin(0.5, HAZARD_ORIGIN_Y).setDepth(depthOf());
    pin(scene, this.sprite, cx + 0.5, cy + 0.5, z, { depth: depthOf });
  }
}
