import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { makePatrol, patrolPosition, stepPatrol, type Patrol } from '../core/patrol';
import type { CollisionWorld } from '../core/world';
import type { EnemyDef } from '../level/schema';
import { TEX } from '../render/placeholders';

const R = 0.32;
const H = 0.3;
/** Pause at each end of the patrol (telegraphs the turn). */
const DWELL = 0.4;

/** Robot vacuum patrolling its path. Touching it hurts; one scratch destroys it. */
export class Roomba {
  readonly sprite: Phaser.GameObjects.Image;
  readonly patrol: Patrol;
  x = 0;
  y = 0;
  z = 0;
  dead = false;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    def: EnemyDef,
  ) {
    // Path waypoints are cells; the roomba runs through cell centres.
    this.patrol = makePatrol(
      def.path.map(([x, y]) => [x + 0.5, y + 0.5] as const),
      def.speed,
      DWELL,
    );
    this.sprite = scene.add.image(0, 0, TEX.roomba).setOrigin(0.5, 0.8);
    this.place(patrolPosition(this.patrol));
  }

  get hitbox(): Box3 {
    return box(this.x - R, this.y - R, this.z, this.x + R, this.y + R, this.z + H);
  }

  update(dt: number): void {
    if (this.dead) return;
    const prevX = this.x;
    const prevY = this.y;
    this.place(stepPatrol(this.patrol, dt));
    const sdx = this.x - prevX - (this.y - prevY);
    if (Math.abs(sdx) > 1e-6) this.sprite.setFlipX(sdx < 0);
  }

  private place(p: { x: number; y: number }): void {
    this.x = p.x;
    this.y = p.y;
    this.z = this.world.surfaceBelow(p.x, p.y, 99) ?? 0;
    const s = worldToScreen(this.x, this.y, this.z);
    this.sprite.setPosition(s.x, s.y).setDepth(entityDepth(this.x, this.y, this.z, R, 4));
  }

  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.scene.tweens.add({
      targets: this.sprite,
      angle: 200,
      y: this.sprite.y - 24,
      alpha: 0,
      scale: 0.4,
      duration: 450,
      ease: 'Quad.Out',
      onComplete: () => this.sprite.destroy(),
    });
  }
}
