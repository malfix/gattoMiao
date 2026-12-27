import type Phaser from 'phaser';
import { box, intersects, type Box3 } from '../core/aabb';
import { boxDepthNear, entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { makeVase, pushVase, stepVase, VASE_H, VASE_R, type Vase, type VaseEvent } from '../core/vases';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import { VASE_ORIGIN_Y } from '../render/lifeArt';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

const boxAt = (x: number, y: number, z: number): Box3 => box(x - VASE_R, y - VASE_R, z, x + VASE_R, y + VASE_R, z + VASE_H);

/** A vase in the level: solid while it stands, pushed by a scratch or a dash (core/vases.ts). */
export class VaseView {
  readonly sprite: Phaser.GameObjects.Image;
  readonly state: Vase;
  /** Scratch that last pushed it: one push per swing. */
  lastSwing = -1;
  /** Still holds the friend's lost thing. */
  full: boolean;
  private solid: Solid;
  private standing = true;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    cx: number,
    cy: number,
    z: number,
    full: boolean,
  ) {
    this.full = full;
    this.state = makeVase(cx + 0.5, cy + 0.5, z);
    this.solid = world.addSolid(makeSolid(boxAt(cx + 0.5, cy + 0.5, z)));
    this.sprite = scene.add.image(0, 0, ...tex(scene, TEX.vase)).setOrigin(0.5, VASE_ORIGIN_Y);
    this.render();
  }

  get box(): Box3 {
    return boxAt(this.state.x, this.state.y, this.state.z);
  }
  get atRest(): boolean {
    return this.state.mode === 'rest';
  }

  /** Pushes it away from (x, y). False if it cannot move. */
  push(x: number, y: number): boolean {
    if (!this.atRest) return false;
    this.stand(false);
    const ok = pushVase(this.state, x, y, (tx, ty, z) => ({
      blocked: this.world.query(box(tx - VASE_R, ty - VASE_R, z + 0.02, tx + VASE_R, ty + VASE_R, z + VASE_H)).length > 0,
      top: this.world.surfaceBelow(tx, ty, z + 0.02) ?? 0,
    }));
    if (!ok) {
      this.stand(true);
      this.scene.tweens.add({ targets: this.sprite, angle: { from: -7, to: 7 }, duration: 60, yoyo: true, repeat: 1, onComplete: () => this.sprite.setAngle(0) });
    }
    return ok;
  }

  update(dt: number, held: boolean, catBox: Box3): VaseEvent | null {
    const h = this.state.home;
    // The planks (or the bridge) under it are gone: it goes with them.
    if (this.atRest && (this.world.surfaceBelow(this.state.x, this.state.y, this.state.z + 0.02) ?? 0) < this.state.z - 0.05) this.drop();
    const ev = stepVase(this.state, dt, held, !intersects(boxAt(h.x, h.y, h.z), catBox));
    if (this.atRest && !this.standing && !intersects(this.box, catBox)) this.stand(true);
    else if (!this.atRest) this.stand(false);
    if (ev === 'back') this.sprite.setAlpha(0);
    return ev;
  }

  private drop(): void {
    const s = this.state;
    this.stand(false);
    Object.assign(s, { mode: 'slide', tx: s.x, ty: s.y, tz: this.world.surfaceBelow(s.x, s.y, s.z) ?? 0 });
  }

  /** Solid or not; its own box never counts when looking for ground. */
  private stand(on: boolean): void {
    if (on === this.standing) return;
    this.standing = on;
    if (on) {
      this.solid = makeSolid(this.box);
      this.world.addSolid(this.solid);
    } else this.world.removeSolid(this.solid);
  }

  sortAgainst(cat: { x: number; y: number; z: number; r: number }, catDepth: number): void {
    const s = this.state;
    this.sprite.setDepth(boxDepthNear(entityDepth(s.x, s.y, s.z, VASE_R, 4), { x: s.x, y: s.y, r: VASE_R, z: s.z, top: s.z + VASE_H }, cat, catDepth));
  }

  render(): void {
    const s = this.state;
    const p = worldToScreen(s.x, s.y, s.z);
    this.sprite.setVisible(s.mode !== 'gone').setPosition(p.x, p.y).setDepth(entityDepth(s.x, s.y, s.z, VASE_R, 4));
    if (this.sprite.alpha < 1) this.sprite.setAlpha(Math.min(1, this.sprite.alpha + 0.06));
  }
}
