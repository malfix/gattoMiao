import Phaser from 'phaser';
import { box } from '../core/aabb';
import { DEPTH_DIAGONAL, DEPTH_Z } from '../core/depth';
import { cellTopCorner, toView } from '../core/iso';
import { makePatrol, stepPatrol, type Patrol } from '../core/patrol';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import type { PlatformDef } from '../level/schema';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

export const PLATFORM_THICKNESS = 0.25;
/** Seconds a platform rests at each end, so the cat can step on and off. */
export const PLATFORM_DWELL = 1;

/**
 * A w×d slab (top at def.z) moving back and forth along its path; the path is the slab's min corner.
 * Carries whatever stands on it (see physics carry).
 */
export class MovingPlatform {
  readonly solid: Solid;
  readonly patrol: Patrol;
  private pieces: Phaser.GameObjects.Image[] = [];

  constructor(
    scene: Phaser.Scene,
    world: CollisionWorld,
    readonly def: PlatformDef,
  ) {
    this.patrol = makePatrol(def.path, def.speed, PLATFORM_DWELL);
    const [x, y] = def.path[0]!;
    this.solid = world.addSolid(makeSolid(box(x, y, def.z - PLATFORM_THICKNESS, x + def.w, y + def.d, def.z)));
    for (let j = 0; j < Math.ceil(def.d); j++)
      for (let i = 0; i < Math.ceil(def.w); i++) this.pieces.push(scene.add.image(0, 0, ...tex(scene, TEX.slab)).setOrigin(0.5, 0));
    this.render();
  }

  /** Moves the platform one step, recording its displacement for carried bodies. */
  update(dt: number): void {
    const b = this.solid.box;
    const p = stepPatrol(this.patrol, dt);
    this.solid.dx = p.x - b.minX;
    this.solid.dy = p.y - b.minY;
    this.solid.dz = 0;
    this.solid.box = box(p.x, p.y, b.minZ, p.x + this.def.w, p.y + this.def.d, b.maxZ);
  }

  render(): void {
    const b = this.solid.box;
    const w = Math.ceil(this.def.w);
    this.pieces.forEach((img, k) => {
      const i = k % w;
      const j = Math.floor(k / w);
      const top = cellTopCorner(b.minX + i, b.minY + j, b.maxZ);
      // Sorted by the piece's min (view) corner: anything standing on it has its front corner in
      // the same or a later diagonal, so riders always draw on top of the platform.
      const v = toView(b.minX + i + 0.5, b.minY + j + 0.5);
      const diag = Math.floor(v.x - 0.5 + 1e-6) + Math.floor(v.y - 0.5 + 1e-6);
      img.setPosition(top.x, top.y).setDepth(diag * DEPTH_DIAGONAL + b.minZ * DEPTH_Z + 2);
    });
  }
}
