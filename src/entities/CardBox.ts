import Phaser from 'phaser';
import { boxDepthNear, entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { onRelayout } from '../render/relayout';

/** Pair colours: the tape on both boxes of a pair matches. */
export const BOX_TAPE = [0xd8483a, 0x3a86d8, 0x5aae3a, 0xe0a828] as const;
const HALF = 0.34;
const HEIGHT = 0.38;
const CARD = 0xc89a5c;
const CARD_DARK = 0xa07440;
const CARD_LIGHT = 0xe0b878;
const INSIDE = 0x5a3e22;

/**
 * One cardboard box of a pair (world 4), open at the top, on a cell surface. The game logic
 * (core/boxes.ts) decides when the cat goes through; this only draws and squashes the box.
 */
export class CardBox {
  private g: Phaser.GameObjects.Graphics;
  private squash = 0;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
    readonly y: number,
    readonly z: number,
    private tape: number,
  ) {
    this.g = scene.add.graphics();
    this.draw();
    this.g.setDepth(this.ownDepth);
    onRelayout(scene, () => {
      this.draw();
      this.g.setDepth(this.ownDepth);
    });
  }

  /** A little hop of the box when the cat dives in or pops out. */
  bump(): void {
    this.squash = 1;
    this.scene.tweens.addCounter({ from: 1, to: 0, duration: 260, onUpdate: (tw) => ((this.squash = tw.getValue() ?? 0), this.draw()) });
  }

  private get ownDepth(): number {
    return entityDepth(this.x + 0.5, this.y + 0.5, this.z, HALF, 2);
  }

  /** Keeps the box in front of a cat standing behind it. */
  sortAgainst(cat: { x: number; y: number; z: number; r: number }, catDepth: number): void {
    this.g.setDepth(boxDepthNear(this.ownDepth, { x: this.x + 0.5, y: this.y + 0.5, r: HALF, z: this.z, top: this.z + HEIGHT }, cat, catDepth));
  }

  draw(): void {
    const g = this.g.clear();
    const cx = this.x + 0.5;
    const cy = this.y + 0.5;
    const h = HEIGHT * (1 - 0.25 * Math.sin(this.squash * Math.PI));
    const corner = (dx: number, dy: number, dz: number) => worldToScreen(cx + dx, cy + dy, this.z + dz);
    const base = [corner(-HALF, -HALF, 0), corner(HALF, -HALF, 0), corner(HALF, HALF, 0), corner(-HALF, HALF, 0)];
    const rim = [corner(-HALF, -HALF, h), corner(HALF, -HALF, h), corner(HALF, HALF, h), corner(-HALF, HALF, h)];
    // Inside first (seen through the open top), then the two front walls.
    g.fillStyle(INSIDE, 1).fillPoints(rim, true);
    const low = [0, 1, 2, 3].sort((a, b) => base[b]!.y - base[a]!.y)[0]!;
    for (const [n, col] of [[(low + 1) % 4, CARD], [(low + 3) % 4, CARD_DARK]] as const) {
      g.fillStyle(col, 1).fillPoints([base[low]!, base[n]!, rim[n]!, rim[low]!], true);
      g.lineStyle(1, 0x5a3e22, 0.8).strokePoints([base[low]!, base[n]!, rim[n]!, rim[low]!], true);
    }
    // Tape band across the front walls, and open flaps on the rim.
    const band = (t: number) => [0, 1, 2, 3].map((i) => ({ x: base[i]!.x + (rim[i]!.x - base[i]!.x) * t, y: base[i]!.y + (rim[i]!.y - base[i]!.y) * t }));
    const b0 = band(0.55);
    const b1 = band(0.75);
    for (const n of [(low + 1) % 4, (low + 3) % 4]) g.fillStyle(this.tape, 1).fillPoints([b0[low]!, b0[n]!, b1[n]!, b1[low]!], true);
    g.lineStyle(2, CARD_LIGHT, 1).strokePoints(rim, true);
  }
}
