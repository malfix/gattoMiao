import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { makePatrol, patrolPosition, stepPatrol, type Patrol } from '../core/patrol';
import type { CollisionWorld } from '../core/world';
import type { EnemyDef, EnemyType } from '../level/schema';
import { ENEMY_FRAMES } from '../render/outdoorArt';
import { ENEMY_ORIGIN_Y, ENEMY_RES, enemyKey, tex } from '../render/outdoorTextures';

const R = 0.32;
const H = 0.3;
/** Pause at each end of the patrol (telegraphs the turn). */
const DWELL = 0.4;
const SCALE = 1 / ENEMY_RES;
/** Ground distance per walk frame, tiles. */
const STRIDE = 0.12;
/** Ground distance covered by one frog hop, tiles, and its height on screen, px. */
const HOP_LEN = 0.9;
const HOP_PX = 9;

/**
 * Patrolling enemy (crab, hedgehog or frog: same behaviour, different look). Touching it hurts;
 * one scratch destroys it. Historically a robot vacuum, hence the name.
 */
export class Roomba {
  readonly sprite: Phaser.GameObjects.Image;
  readonly patrol: Patrol;
  readonly type: EnemyType;
  x = 0;
  y = 0;
  z = 0;
  dead = false;
  private walked = 0;
  private time = 0;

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
    this.type = def.type;
    this.sprite = scene.add.image(0, 0, ...tex(scene, enemyKey(this.type, 0))).setOrigin(0.5, ENEMY_ORIGIN_Y).setScale(SCALE);
    this.place(patrolPosition(this.patrol));
  }

  get hitbox(): Box3 {
    return box(this.x - R, this.y - R, this.z, this.x + R, this.y + R, this.z + H);
  }

  update(dt: number): void {
    if (this.dead) return;
    const prevX = this.x;
    const prevY = this.y;
    this.time += dt;
    this.place(stepPatrol(this.patrol, dt));
    const moved = Math.hypot(this.x - prevX, this.y - prevY);
    this.walked += moved;
    // Only the hedgehog is drawn in profile; crab and frog face the camera.
    const sdx = this.x - prevX - (this.y - prevY);
    if (this.type === 'riccio' && Math.abs(sdx) > 1e-6) this.sprite.setFlipX(sdx < 0);
    this.animate(moved > 1e-6);
  }

  private animate(moving: boolean): void {
    let frame = 0;
    let lift = 0;
    if (this.type === 'rana') {
      const ph = (this.walked / HOP_LEN) % 1;
      if (moving && ph < 0.6) {
        frame = 2;
        lift = Math.sin((ph / 0.6) * Math.PI) * HOP_PX;
      } else if (!moving && this.time % 2 < 0.45) frame = 1; // throat puff while resting
    } else if (moving) frame = Math.floor(this.walked / STRIDE) % ENEMY_FRAMES[this.type];
    this.sprite.setTexture(...tex(this.scene, enemyKey(this.type, frame)));
    const s = worldToScreen(this.x, this.y, this.z);
    this.sprite.setY(s.y - lift);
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
      scale: SCALE * 0.4,
      duration: 450,
      ease: 'Quad.Out',
      onComplete: () => this.sprite.destroy(),
    });
  }
}
