import Phaser from 'phaser';
import { TILE_H } from '../config';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { makePatrol, patrolPosition, stepPatrol, type Patrol } from '../core/patrol';
import type { MovingCushionDef } from '../level/schema';
import { tex } from '../render/outdoorTextures';
import { CUSHION_PX, TEX } from '../render/placeholders';

const HALF = 0.4;
const LIFT = 6;
/** Seconds it rests at each end of its path. */
const DWELL = 0.6;

/** A bouncy mushroom sliding along a path of cells (the bounce itself is core/cushion.ts). */
export class MovingCushion {
  readonly sprite: Phaser.GameObjects.Image;
  readonly patrol: Patrol;
  box: Box3;

  constructor(
    private scene: Phaser.Scene,
    def: MovingCushionDef,
    readonly z: number,
  ) {
    this.patrol = makePatrol(def.path.map(([x, y]) => [x + 0.5, y + 0.5] as const), def.speed, DWELL);
    this.sprite = scene.add.image(0, 0, ...tex(scene, TEX.cushion)).setOrigin(0.5, TILE_H / 2 / (TILE_H + CUSHION_PX)).setTint(0xffd0a0);
    this.box = box(0, 0, 0, 0, 0, 0);
    this.place(patrolPosition(this.patrol));
  }

  update(dt: number): void {
    this.place(stepPatrol(this.patrol, dt));
  }

  /** Re-projects the sprite where it is now (after the view turns). */
  redraw(): void {
    this.place(patrolPosition(this.patrol));
  }

  private place(p: { x: number; y: number }): void {
    this.box = box(p.x - HALF, p.y - HALF, this.z - 0.2, p.x + HALF, p.y + HALF, this.z);
    const c = worldToScreen(p.x, p.y, this.z);
    this.sprite.setPosition(c.x, c.y - LIFT).setDepth(entityDepth(p.x, p.y, this.z, HALF, 2));
  }

  squish(): void {
    this.scene.tweens.killTweensOf(this.sprite);
    this.sprite.setScale(1.15, 0.5);
    this.scene.tweens.add({ targets: this.sprite, scaleX: 1, scaleY: 1, duration: 420, ease: 'Elastic.Out' });
  }
}
