import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { hitBrain, isHarmless, isVulnerable, makeBrain, stepBrain, type EnemyBrain, type EnemySense } from '../core/enemyAI';
import { viewFor, type PoseName } from '../core/catPose';
import { CAT_DISPLAY_SCALE, CAT_LEVEL_SCALE, CAT_ORIGIN_Y, catTextureKey, ensureCatTextures } from '../render/catArt';
import { vecToView, worldToScreen } from '../core/iso';
import type { CollisionWorld } from '../core/world';
import type { EnemyDef, EnemyType } from '../level/schema';
import { ENEMY_FRAMES, HOG_BALL_FRAME } from '../render/enemyArt';
import { ENEMY_ORIGIN_Y, ENEMY_RES, enemyKey, tex } from '../render/outdoorTextures';
import { TILE_Z } from '../config';

const R = 0.32;
/** Texture family of the rival cats (render/catArt.ts). */
const RIVAL_SKIN = 'nero';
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
  /** Scratch swing (Cat.scratchId) that last hit it: one hit per swing. */
  lastSwing = -1;
  private walked = 0;
  private time = 0;
  /** Rival cat: last direction of travel (for its view). */
  private fx = 1;
  private fy = 0;
  private bang?: Phaser.GameObjects.Text;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    def: EnemyDef,
  ) {
    const [px, py] = def.path[0]!;
    this.brain = makeBrain(def.type, def.path, def.speed, world.heightAt(px, py));
    this.type = def.type;
    if (this.type === 'gatto') {
      // The rival cat is drawn like the player's cat: a black one, a little greyed.
      ensureCatTextures(scene, RIVAL_SKIN);
      this.sprite = scene.add.image(0, 0, catTextureKey(RIVAL_SKIN, 'idle')).setOrigin(0.5, CAT_ORIGIN_Y).setScale(CAT_DISPLAY_SCALE * CAT_LEVEL_SCALE).setTint(0xc8c0e0);
    } else this.sprite = scene.add.image(0, 0, ...tex(scene, enemyKey(this.type, 0))).setOrigin(0.5, ENEMY_ORIGIN_Y).setScale(SCALE);
    this.place();
  }

  get hitbox(): Box3 {
    const z = this.z + this.brain.lift;
    return box(this.x - R, this.y - R, z, this.x + R, this.y + R, z + H);
  }

  /** False while it cannot hurt (a stunned rival cat). */
  get harmful(): boolean {
    return !this.dead && !isHarmless(this.brain);
  }

  /** A scratch landed: true if that finished it (then it plays the knock-out), false if it only stunned it. */
  hit(): boolean {
    if (!hitBrain(this.brain)) {
      this.scene.tweens.add({ targets: this.sprite, angle: { from: -15, to: 15 }, duration: 80, yoyo: true, repeat: 3, onComplete: () => this.sprite.setAngle(0) });
      return false;
    }
    this.kill();
    return true;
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
    if (moved > 1e-4) {
      this.fx = (this.x - prevX) / moved;
      this.fy = (this.y - prevY) / moved;
    }
    if (prevMode !== 'spotted' && this.brain.mode === 'spotted') this.exclaim();
    this.animate(moved > 1e-6);
  }

  /** Heard a meow. */
  wonder(): void {
    this.exclaim('?');
  }

  /** A "!" over a crab that has spotted the cat (a "?" if it only heard it). */
  private exclaim(mark = '!'): void {
    this.bang?.destroy();
    const s = this.sprite;
    this.bang = this.scene.add
      .text(s.x, s.y - 30, mark, { fontFamily: 'sans-serif', fontSize: '20px', fontStyle: 'bold', color: '#ffe066', stroke: '#2b2118', strokeThickness: 4 })
      .setOrigin(0.5, 1)
      .setDepth(s.depth + 1)
      .setResolution(2);
    this.scene.tweens.add({ targets: this.bang, y: s.y - 40, alpha: 0, delay: 250, duration: 400, onComplete: () => this.bang?.destroy() });
  }

  private animate(moving: boolean): void {
    const b = this.brain;
    if (this.type === 'gatto') return this.animateCat(moving);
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
    // Only the hedgehog is drawn in profile (facing right); crab and frog face the camera.
    // Its last walking direction is projected through the current view every frame, so it
    // keeps facing the right way when the view turns, even standing still.
    if (this.type === 'riccio') {
      const v = vecToView(this.fx, this.fy);
      if (Math.abs(v.x - v.y) > 1e-6) this.sprite.setFlipX(v.x - v.y < 0);
    }
    const s = worldToScreen(this.x, this.y, this.z);
    this.sprite.setPosition(s.x + jitter, s.y - b.lift * TILE_Z - Math.max(0, hop));
  }

  private animateCat(moving: boolean): void {
    const b = this.brain;
    const pose: PoseName = b.mode === 'stun' ? 'fall' : b.mode === 'spotted' ? 'scratch' : b.mode === 'tired' ? 'sit' : moving ? 'run' : 'idle';
    const frame = pose === 'run' ? Math.floor(this.walked / 0.22) % 4 : pose === 'sit' ? 0 : Math.floor(this.time / 0.55) % 2;
    const { view, flip } = viewFor(this.fx, this.fy);
    this.sprite.setTexture(catTextureKey(RIVAL_SKIN, pose, pose === 'idle' || pose === 'run' ? frame : 0, view)).setFlipX(flip);
    const s = worldToScreen(this.x, this.y, this.z);
    this.sprite.setPosition(s.x, s.y + 2);
  }

  /** Re-projects the sprite where it is now, facing the right way (after the view turns). */
  redraw(): void {
    if (this.dead) return;
    this.place();
    this.animate(false);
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
