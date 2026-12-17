import Phaser from 'phaser';
import { box } from '../core/aabb';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import type { RopeDef } from '../level/schema';
import { onRelayout } from '../render/relayout';

/** Half-width of the walkable rope, tiles: narrow, the cat has to stay on the line. */
export const ROPE_HALF = 0.14;
const THICK = 0.08;

/**
 * A tightrope between two cells (row or column) at height z: a thin solid the cat can walk along.
 * Drawn one cell at a time so each piece sorts with the terrain around it.
 */
export class Rope {
  readonly solid: Solid;

  constructor(scene: Phaser.Scene, world: CollisionWorld, readonly def: RopeDef) {
    const [x0, y0] = def.from;
    const [x1, y1] = def.to;
    const along = y0 === y1 ? 'x' : 'y';
    const lo = Math.min(along === 'x' ? x0 : y0, along === 'x' ? x1 : y1) + 0.5;
    const hi = Math.max(along === 'x' ? x0 : y0, along === 'x' ? x1 : y1) + 0.5;
    const c = (along === 'x' ? y0 : x0) + 0.5;
    const b = along === 'x' ? box(lo, c - ROPE_HALF, def.z - THICK, hi, c + ROPE_HALF, def.z) : box(c - ROPE_HALF, lo, def.z - THICK, c + ROPE_HALF, hi, def.z);
    this.solid = world.addSolid(makeSolid(b));
    let drawn: Phaser.GameObjects.Graphics[] = [];
    const draw = () => {
      for (const g of drawn) g.destroy();
      drawn = this.draw(scene, along, lo, hi, c);
    };
    draw();
    // Drawn in screen space: redraw when the view turns.
    onRelayout(scene, draw);
  }

  private draw(scene: Phaser.Scene, along: 'x' | 'y', lo: number, hi: number, c: number): Phaser.GameObjects.Graphics[] {
    const def = this.def;
    const out: Phaser.GameObjects.Graphics[] = [];
    // Pieces, one per cell crossed.
    for (let t = lo; t < hi - 1e-6; t += 1) {
      const a = Math.min(t + 1, hi);
      const [ax, ay, bx, by] = along === 'x' ? [t, c, a, c] : [c, t, c, a];
      const p = worldToScreen(ax, ay, def.z);
      const q = worldToScreen(bx, by, def.z);
      const sag = Math.sin(((t - lo + 0.5) / (hi - lo)) * Math.PI) * 2;
      const g = scene.add.graphics().setDepth(entityDepth((ax + bx) / 2, (ay + by) / 2, def.z, 0.5, 1));
      g.lineStyle(3, 0x4a3018, 1).lineBetween(p.x, p.y + 1 + sag, q.x, q.y + 1 + sag);
      g.lineStyle(1.4, 0xe8d0a0, 1).lineBetween(p.x, p.y + sag, q.x, q.y + sag);
      out.push(g);
    }
    // Posts at both ends.
    for (const [x, y] of [def.from, def.to]) {
      const top = worldToScreen(x + 0.5, y + 0.5, def.z + 0.35);
      const foot = worldToScreen(x + 0.5, y + 0.5, def.z - 0.6);
      const g = scene.add.graphics().setDepth(entityDepth(x + 0.5, y + 0.5, def.z, 0.3, 3));
      g.lineStyle(5, 0x3a2410, 1).lineBetween(top.x, top.y, foot.x, foot.y);
      g.lineStyle(3, 0x8a6038, 1).lineBetween(top.x - 0.5, top.y, foot.x - 0.5, foot.y);
      out.push(g);
    }
    return out;
  }
}
