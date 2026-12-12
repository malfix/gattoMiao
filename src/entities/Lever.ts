import Phaser from 'phaser';
import { TILE_Z } from '../config';
import { box, type Box3 } from '../core/aabb';
import { blockDepth, DEPTH_DIAGONAL, DEPTH_Z, entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import type { SwitchDef } from '../level/schema';
import { GATE_BLOCKS } from '../render/outdoorArt';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

const BRIDGE_THICKNESS = 0.25;
const GATE_INSET = 0.04;
/** Lever art: base centre at (20, 38) of its 40 × 44 frame. */
const LEVER_ORIGIN = { x: 20 / 40, y: 38 / 44 };
const GATE_TEX_PAD = 8;

interface Gate {
  solid: Solid;
  sprite: Phaser.GameObjects.Image;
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
  ) {
    const c = worldToScreen(def.x + 0.5, def.y + 0.5, z);
    this.sprite = scene.add
      .image(c.x, c.y, ...tex(scene, TEX.leverOff))
      .setOrigin(LEVER_ORIGIN.x, LEVER_ORIGIN.y)
      .setDepth(entityDepth(def.x + 0.5, def.y + 0.5, z, 0.3, 3));
    this.hitbox = box(def.x + 0.2, def.y + 0.2, z, def.x + 0.8, def.y + 0.8, z + 0.7);

    const bz = def.z ?? z;
    for (const [x, y] of def.bridge) {
      const p = worldToScreen(x, y, bz);
      const sprite = scene.add
        .image(p.x, p.y + bz * TILE_Z, ...tex(scene, TEX.slab))
        .setOrigin(0.5, 0)
        .setAlpha(0)
        .setVisible(false)
        .setDepth((x + y) * DEPTH_DIAGONAL + (bz - BRIDGE_THICKNESS) * DEPTH_Z + 2);
      this.bridges.push({ solid: makeSolid(box(x, y, bz - BRIDGE_THICKNESS, x + 1, y + 1, bz)), sprite, y: p.y });
    }
    for (const [x, y] of def.gate) {
      const h = world.heightAt(x, y);
      const top = worldToScreen(x, y, h + GATE_BLOCKS);
      const texH = 32 + GATE_BLOCKS * TILE_Z + GATE_TEX_PAD;
      const sprite = scene.add
        .image(top.x, top.y, ...tex(scene, TEX.gate))
        .setOrigin(0.5, GATE_TEX_PAD / texH)
        .setDepth(blockDepth(x, y, h + GATE_BLOCKS - 1) + 0.5);
      const solid = world.addSolid(makeSolid(box(x + GATE_INSET, y + GATE_INSET, h, x + 1 - GATE_INSET, y + 1 - GATE_INSET, h + GATE_BLOCKS)));
      this.gates.push({ solid, sprite });
    }
  }

  /** Pulls the lever: bridges rise, gates sink. Returns false if it was already pulled. */
  pull(): boolean {
    if (this.pulled) return false;
    this.pulled = true;
    this.sprite.setTexture(...tex(this.scene, TEX.leverOn));
    this.scene.tweens.add({ targets: this.sprite, scaleY: 0.85, yoyo: true, duration: 90 });
    this.bridges.forEach((b, i) => {
      this.world.addSolid(b.solid);
      b.sprite.setVisible(true);
      this.scene.tweens.add({ targets: b.sprite, y: b.y, alpha: 1, delay: 120 + i * 90, duration: 500, ease: 'Back.Out' });
    });
    for (const g of this.gates) {
      this.world.removeSolid(g.solid);
      this.scene.tweens.add({ targets: g.sprite, y: g.sprite.y + GATE_BLOCKS * TILE_Z, alpha: 0, duration: 700, ease: 'Quad.In', onComplete: () => g.sprite.setVisible(false) });
    }
    return true;
  }
}
