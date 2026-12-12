import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { isVulnerable, makeBrain, stepBrain, type EnemyBrain, type EnemySense } from '../core/enemyAI';
import { worldToScreen } from '../core/iso';
import type { CollisionWorld } from '../core/world';
import type { EnemyDef, EnemyType } from '../level/schema';
import { ENEMY_FRAMES, HOG_BALL_FRAME } from '../render/outdoorArt';
import { ENEMY_ORIGIN_Y, ENEMY_RES, enemyKey, tex } from '../render/outdoorTextures';
import { TILE_Z } from '../config';

const R = 0.32;
const H = 0.3;
const SCALE = 1 / ENEMY_RES;
/** Ground distance per walk frame, tiles. */
const STRIDE = 0.12;

/**
 * Enemy on a patrol path (crab, hedgehog or frog; behaviour in core/enemyAI.ts). Touching it
 * hurts; one scratch destroys it, unless it is a curled hedgehog. Historically a robot vacuum,
 * hence the name.
 */
export class Roomba {
  readonly sprite: Phaser.GameObjects.Image;
  readonly brain: EnemyBrain;
  readonly type: EnemyType;
  x = 0;
  y = 0;
  z = 0;
  dead = false;
  private walked = 0;
  private time = 0;
  private bang?: Phaser.GameObjects.Text;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    def: EnemyDef,
  ) {
    const [px, py] = def.path[0]!;
    this.brain = makeBrain(def.type, def.path, def.speed, world.heightAt(px, py));
    this.type = def.type;
    this.sprite = scene.add.image(0, 0, ...tex(scene, enemyKey(this.type, 0))).setOrigin(0.5, ENEMY_ORIGIN_Y).setScale(SCALE);
    this.place();
  }

  get hitbox(): Box3 {
    const z = this.z + this.brain.lift;
    return box(this.x - R, this.y - R, z, this.x + R, this.y + R, z + H);
  }

  /** False while a hedgehog is curled up: scratches bounce off. */
  get vulnerable(): boolean {
    return isVulnerable(this.brain);
  }

  update(dt: number, catX: number, catY: number, catZ: number): void {
    if (this.dead) return;
    const prevX = this.x;
    const prevY = this.y;
    const prevMode = this.brain.mode;
    this.time += dt;
    const sense: EnemySense = { catX, catY, catZ, groundZ: this.z, heightAt: (cx, cy) => this.world.heightAt(cx, cy) };
    stepBrain(this.brain, dt, sense);
    this.place();
    const moved = Math.hypot(this.x - prevX, this.y - prevY);
    this.walked += moved;
    // Only the hedgehog is drawn in profile; crab and frog face the camera.
    const sdx = this.x - prevX - (this.y - prevY);
    if (this.type === 'riccio' && Math.abs(sdx) > 1e-6) this.sprite.setFlipX(sdx < 0);
    if (prevMode !== 'spotted' && this.brain.mode === 'spotted') this.exclaim();
    this.animate(moved > 1e-6);
  }

  /** A "!" over a crab that has spotted the cat. */
  private exclaim(): void {
    this.bang?.destroy();
    const s = this.sprite;
    this.bang = this.scene.add
      .text(s.x, s.y - 30, '!', { fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffe066', stroke: '#2b2118', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(s.depth + 1)
      .setResolution(2);
    this.scene.tweens.add({ targets: this.bang, y: s.y - 40, alpha: 0, delay: 250, duration: 400, onComplete: () => this.bang?.destroy() });
  }

  private animate(moving: boolean): void {
    const b = this.brain;
    let frame = 0;
    let jitter = 0;
    let hop = 0;
    if (this.type === 'rana') {
      if (b.mode === 'hop') frame = 2;
      else if (this.time % 2 < 0.45) frame = 1; // throat puff while resting
    } else if (this.type === 'riccio' && b.mode === 'curl') frame = HOG_BALL_FRAME;
    else if (this.type === 'riccio' && b.mode === 'warn') jitter = Math.sin(this.time * 70) * 1.5;
    else if (b.mode === 'spotted') {
      frame = 1;
      hop = Math.sin(Math.min(1, (0.35 - b.timer) / 0.2) * Math.PI) * 5;
    } else if (moving) frame = Math.floor(this.walked / STRIDE) % ENEMY_FRAMES[this.type];
    this.sprite.setTexture(...tex(this.scene, enemyKey(this.type, frame)));
    const s = worldToScreen(this.x, this.y, this.z);
    this.sprite.setPosition(s.x + jitter, s.y - b.lift * TILE_Z - Math.max(0, hop));
  }

  private place(): void {
    this.x = this.brain.x;
    this.y = this.brain.y;
    this.z = this.world.surfaceBelow(this.x, this.y, 99) ?? 0;
    const s = worldToScreen(this.x, this.y, this.z);
    this.sprite.setPosition(s.x, s.y - this.brain.lift * TILE_Z).setDepth(entityDepth(this.x, this.y, this.z, R, 4));
  }

  /** Scratch bounced off a curled hedgehog: a little shove of the sprite. */
  deflect(): void {
    this.scene.tweens.add({ targets: this.sprite, scaleX: SCALE * 1.15, scaleY: SCALE * 0.85, yoyo: true, duration: 80 });
  }

  kill(): void {
    if (this.dead) return;
    this.dead = true;
    this.bang?.destroy();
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
