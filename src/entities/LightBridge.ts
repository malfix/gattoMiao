import Phaser from 'phaser';
import { box, intersects, type Box3 } from '../core/aabb';
import { cellDiagonal, DEPTH_DIAGONAL, DEPTH_Z } from '../core/depth';
import { getViewRotation, worldToScreen } from '../core/iso';
import { makeSolid, type CollisionWorld, type Solid } from '../core/world';
import type { LightBridgeDef } from '../level/schema';
import { bridgeHint, bridgeSolidIn } from '../core/lightBridges';
import { onRelayout } from '../render/relayout';
import { THEME } from '../render/cartoon/theme';
import { DRAWN } from '../render/style';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

/** Thickness of a lit bridge, tiles. */
export const LIGHT_BRIDGE_THICKNESS = 0.15;
const LIT_FILL = 0xffe7a0;
const LIT_EDGE = 0xfff7d8;
const LIT_SIDE = 0xd8a040;
const DIM_EDGE = DRAWN ? 0xffffff : 0xbcd2ff;
/** The cartoon water is bright: stronger lines, and ink around the lit bridge. */
const DIM_ALPHA = DRAWN ? 0.85 : 0.45;
const INK = THEME.sprite.outline;
/** Shadow bridges (world 5): dusky violet stone instead of lantern light. */
const SHADOW_FILL = 0x4a3a6e;
const SHADOW_EDGE = 0x9a86d8;
const SHADOW_SIDE = 0x2c2244;


/**
 * A bridge of lantern light (world 4): its cells are solid only while the view is turned to
 * `def.view`. Turning away drops whoever stands on it; turning to it while the cat is inside its
 * volume waits until the cat is out (like a palisade). Unlit, only a faint outline shows, with
 * the turns needed (⟳ / ⟲) over its middle cell.
 */
export class LightBridge {
  readonly solids: Solid[];
  lit = false;
  /** Lit but some cells still wait for the cat to leave them. */
  private pending = new Set<number>();
  private drawn: Phaser.GameObjects.GameObject[] = [];
  private time = 0;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    readonly def: LightBridgeDef,
  ) {
    this.solids = def.cells.map(([x, y]) => makeSolid(box(x, y, def.z - LIGHT_BRIDGE_THICKNESS, x + 1, y + 1, def.z)));
    onRelayout(scene, () => this.draw());
  }

  /** Solid boxes (also while waiting), for tests and the debug view. */
  get boxes(): Box3[] {
    return this.solids.map((s) => s.box);
  }

  /**
   * Called every step with the current view and the cat's box. Returns 'on' / 'off' when the
   * bridge lights up or goes dark this step. `forced`: there whatever the view (the firefly).
   */
  update(dt: number, view: number, catBox: Box3, forced = false): 'on' | 'off' | null {
    this.time += dt;
    const want = forced || bridgeSolidIn(this.def, view);
    let event: 'on' | 'off' | null = null;
    if (want && !this.lit) {
      this.lit = true;
      this.solids.forEach((_, i) => this.pending.add(i));
      event = 'on';
      this.draw();
    } else if (!want && this.lit) {
      this.lit = false;
      for (const s of this.solids) this.world.removeSolid(s);
      this.pending.clear();
      event = 'off';
      this.draw();
    }
    for (const i of [...this.pending]) {
      const s = this.solids[i]!;
      if (intersects(s.box, catBox)) continue;
      this.world.addSolid(s);
      this.pending.delete(i);
    }
    // A slow shimmer while lit.
    if (this.lit) for (const g of this.drawn) if (g instanceof Phaser.GameObjects.Graphics) g.setAlpha(0.85 + 0.15 * Math.sin(this.time * 3));
    return event;
  }

  /** Redraws for the current view and state (also on view turns). */
  draw(): void {
    for (const g of this.drawn) g.destroy();
    this.drawn = [];
    const z = this.def.z;
    const zb = z - LIGHT_BRIDGE_THICKNESS;
    for (const [x, y] of this.def.cells) {
      const g = this.scene.add.graphics().setDepth(cellDiagonal(x, y) * DEPTH_DIAGONAL + zb * DEPTH_Z + 2);
      const top = [worldToScreen(x, y, z), worldToScreen(x + 1, y, z), worldToScreen(x + 1, y + 1, z), worldToScreen(x, y + 1, z)];
      if (this.lit) {
        // Visible sides: the two lowest corners on screen and their neighbours.
        const bottom = top.map((p) => ({ x: p.x, y: p.y + (worldToScreen(0, 0, 0).y - worldToScreen(0, 0, LIGHT_BRIDGE_THICKNESS).y) }));
        const order = [0, 1, 2, 3].sort((a, b) => top[b]!.y - top[a]!.y);
        const low = order[0]!;
        for (const n of [(low + 1) % 4, (low + 3) % 4]) {
          g.fillStyle(this.def.shadow ? SHADOW_SIDE : LIT_SIDE, 0.9);
          g.fillPoints([top[low]!, top[n]!, bottom[n]!, bottom[low]!], true);
        }
        g.fillStyle(this.def.shadow ? SHADOW_FILL : LIT_FILL, 0.9).fillPoints(top, true);
        g.lineStyle(DRAWN ? 2.2 : 1.5, DRAWN ? INK : this.def.shadow ? SHADOW_EDGE : LIT_EDGE, 1).strokePoints(top, true);
      } else {
        g.lineStyle(DRAWN ? 2 : 1, this.def.shadow ? SHADOW_EDGE : DIM_EDGE, DIM_ALPHA).strokePoints(top, true);
        // Dotted inner diamond: a hint of the bridge to come.
        const c = worldToScreen(x + 0.5, y + 0.5, z);
        g.fillStyle(DIM_EDGE, 0.35).fillCircle(c.x, c.y, 1.6);
      }
      this.drawn.push(g);
    }
    if (!this.lit) {
      const [mx, my] = this.def.cells[Math.floor(this.def.cells.length / 2)]!;
      const p = worldToScreen(mx + 0.5, my + 0.5, z);
      const label = this.scene.add
        .text(p.x, p.y - 4, bridgeHint(getViewRotation(), this.def), { ...TEXT, fontSize: '15px', color: '#dfe8ff', stroke: '#1d1a24', strokeThickness: 3 })
        .setOrigin(0.5, 1)
        .setAlpha(0.8)
        .setDepth(cellDiagonal(mx, my) * DEPTH_DIAGONAL + z * DEPTH_Z + 8);
      this.drawn.push(label);
    }
  }
}
