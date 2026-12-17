import Phaser from 'phaser';
import { TILE_Z } from '../config';
import { box, intersects, type Box3 } from '../core/aabb';
import { blockDepth, cellDiagonal, DEPTH_DIAGONAL, DEPTH_Z, entityDepth } from '../core/depth';
import { cellTopCorner, worldToScreen } from '../core/iso';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import type { SwitchDef } from '../level/schema';
import { GATE_BLOCKS } from '../render/propArt';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { goodColor } from '../render/palette';
import { pin } from '../render/relayout';

const BRIDGE_THICKNESS = 0.25;
const GATE_INSET = 0.04;
/** Lever art: base centre at (20, 38) of its 40 × 44 frame. */
const LEVER_ORIGIN = { x: 20 / 40, y: 38 / 44 };
const GATE_TEX_PAD = 8;

interface Gate {
  solid: Solid;
  sprite: Phaser.GameObjects.Image;
  /** Sprite y while standing. */
  y: number;
}
interface Bridge {
  solid: Solid;
  sprite: Phaser.GameObjects.Image;
  y: number;
}

/**
 * A lever (scratch it once) with what it controls: plank bridges that rise out of the water and
 * palisades that sink into the ground.
 */
export class Lever {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;
  pulled = false;
  private gates: Gate[] = [];
  private bridges: Bridge[] = [];

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    readonly def: SwitchDef,
    z: number,
    /** Pressure plate: active this many seconds after the cat steps on it, then everything resets. */
    readonly plateTime: number | null = null,
  ) {
    const c = worldToScreen(def.x + 0.5, def.y + 0.5, z);
    if (plateTime !== null) {
      const top = cellTopCorner(def.x, def.y, z);
      this.sprite = scene.add
        .image(top.x, top.y, ...tex(scene, TEX.plate))
        .setOrigin(0.5, 0)
        .setDepth(entityDepth(def.x + 0.5, def.y + 0.5, z, 0.5, 1));
      pin(scene, this.sprite, def.x + 0.5, def.y + 0.5, z, { depth: () => entityDepth(def.x + 0.5, def.y + 0.5, z, 0.5, 1) });
      // Standing on it (feet on the cell top) presses it.
      this.hitbox = box(def.x + 0.15, def.y + 0.15, z, def.x + 0.85, def.y + 0.85, z + 0.15);
    } else {
      this.sprite = scene.add
        .image(c.x, c.y, ...tex(scene, TEX.leverOff))
        .setOrigin(LEVER_ORIGIN.x, LEVER_ORIGIN.y)
        .setDepth(entityDepth(def.x + 0.5, def.y + 0.5, z, 0.3, 3));
      pin(scene, this.sprite, def.x + 0.5, def.y + 0.5, z, { depth: () => entityDepth(def.x + 0.5, def.y + 0.5, z, 0.3, 3) });
      this.hitbox = box(def.x + 0.2, def.y + 0.2, z, def.x + 0.8, def.y + 0.8, z + 0.7);
    }

    const bz = def.z ?? z;
    for (const [x, y] of def.bridge) {
      const p = cellTopCorner(x, y, bz);
      const depth = () => cellDiagonal(x, y) * DEPTH_DIAGONAL + (bz - BRIDGE_THICKNESS) * DEPTH_Z + 2;
      const sprite = scene.add
        .image(p.x, p.y + bz * TILE_Z, ...tex(scene, TEX.slab))
        .setOrigin(0.5, 0)
        .setAlpha(0)
        .setVisible(false)
        .setDepth(depth());
      const bridge: Bridge = { solid: makeSolid(box(x, y, bz - BRIDGE_THICKNESS, x + 1, y + 1, bz)), sprite, y: p.y };
      pin(scene, sprite, x + 0.5, y + 0.5, bz, { depth, moved: (_dx, dy) => (bridge.y += dy) });
      this.bridges.push(bridge);
    }
    for (const [x, y] of def.gate) {
      const h = world.heightAt(x, y);
      const top = cellTopCorner(x, y, h + GATE_BLOCKS);
      const texH = 32 + GATE_BLOCKS * TILE_Z + GATE_TEX_PAD;
      const depth = () => blockDepth(x, y, h + GATE_BLOCKS - 1) + 0.5;
      const sprite = scene.add
        .image(top.x, top.y, ...tex(scene, TEX.gate))
        .setOrigin(0.5, GATE_TEX_PAD / texH)
        .setDepth(depth());
      const solid = world.addSolid(makeSolid(box(x + GATE_INSET, y + GATE_INSET, h, x + 1 - GATE_INSET, y + 1 - GATE_INSET, h + GATE_BLOCKS)));
      const gate: Gate = { solid, sprite, y: top.y };
      pin(scene, sprite, x + 0.5, y + 0.5, h + GATE_BLOCKS, { depth, moved: (_dx, dy) => (gate.y += dy) });
      this.gates.push(gate);
    }
  }

  /** Seconds left before a pressure plate resets (0 when not active). */
  timer = 0;

  /** Pulls the lever (or presses the plate): bridges rise, gates sink. Returns false if it was already active. */
  pull(): boolean {
    if (this.plateTime !== null && this.pulled) {
      this.timer = this.plateTime; // stepping on it again restarts the countdown
      return false;
    }
    if (this.pulled) return false;
    this.pulled = true;
    if (this.plateTime !== null) {
      this.timer = this.plateTime;
      this.sprite.setTint(goodColor());
    } else {
      this.sprite.setTexture(...tex(this.scene, TEX.leverOn));
      this.scene.tweens.add({ targets: this.sprite, scaleY: 0.85, yoyo: true, duration: 90 });
    }
    this.bridges.forEach((b, i) => {
      this.world.addSolid(b.solid);
      b.sprite.setVisible(true);
      this.scene.tweens.add({ targets: b.sprite, y: b.y, alpha: 1, delay: 120 + i * 90, duration: 500, ease: 'Back.Out' });
    });
    for (const g of this.gates) {
      this.world.removeSolid(g.solid);
      this.scene.tweens.killTweensOf(g.sprite);
      this.scene.tweens.add({ targets: g.sprite, y: g.y + GATE_BLOCKS * TILE_Z, alpha: 0, duration: 700, ease: 'Quad.In', onComplete: () => g.sprite.setVisible(false) });
    }
    return true;
  }

  /**
   * Pressure plates count down and reset: bridges sink (whoever stands on them falls), gates rise
   * again (only once the cat is out of their cell). Returns 'tick' during the last 2 s, 'reset' when done.
   */
  update(dt: number, catBox: Box3): 'tick' | 'reset' | null {
    if (this.plateTime === null || !this.pulled) return null;
    const before = this.timer;
    this.timer = Math.max(0, this.timer - dt);
    // Blink faster as time runs out.
    const blink = this.timer < 2 ? Math.floor(this.timer * 8) % 2 : 0;
    this.sprite.setTint(blink ? 0xffffff : goodColor());
    if (this.timer > 0) return Math.floor(before) !== Math.floor(this.timer) && this.timer < 3 ? 'tick' : null;
    if (this.gates.some((g) => intersects(g.solid.box, catBox))) return null; // wait until the cat steps out
    this.pulled = false;
    this.sprite.clearTint();
    for (const b of this.bridges) {
      this.world.removeSolid(b.solid);
      this.scene.tweens.killTweensOf(b.sprite);
      this.scene.tweens.add({ targets: b.sprite, alpha: 0, y: b.y + 30, duration: 400, ease: 'Quad.In', onComplete: () => b.sprite.setVisible(false) });
    }
    for (const g of this.gates) {
      this.world.addSolid(g.solid);
      this.scene.tweens.killTweensOf(g.sprite);
      g.sprite.setVisible(true);
      this.scene.tweens.add({ targets: g.sprite, y: g.y, alpha: 1, duration: 400, ease: 'Back.Out' });
    }
    return 'reset';
  }
}
