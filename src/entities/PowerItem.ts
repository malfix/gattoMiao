import Phaser from 'phaser';
import { box, type Box3 } from '../core/aabb';
import { cellDiagonal, DEPTH_DIAGONAL, DEPTH_Z, entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { YARN_SPEED } from '../core/powers';
import { makeSolid, type CollisionWorld } from '../core/world';
import type { LostThing, PowerDef, PowerKind } from '../level/schema';
import { THEME } from '../render/cartoon/theme';
import { thingKey } from '../render/lifeArt';
import { tex } from '../render/outdoorTextures';
import { onRelayout } from '../render/relayout';
import { DRAWN } from '../render/style';

const THICKNESS = 0.12;
const WOOL = 0xf0628a;
const WOOL_SIDE = 0xb93d62;
const WOOL_LIGHT = 0xffc2d4;

/** A thing on the ground, bobbing, that the cat takes by touching it: a power or a friend's lost thing. */
export class Thing {
  readonly sprite: Phaser.GameObjects.Image;
  readonly hitbox: Box3;
  taken = false;
  private time = 0;

  constructor(
    scene: Phaser.Scene,
    readonly kind: PowerKind | LostThing,
    readonly x: number,
    readonly y: number,
    readonly z: number,
  ) {
    this.sprite = scene.add.image(0, 0, ...tex(scene, thingKey(kind)));
    this.hitbox = box(x - 0.4, y - 0.4, z, x + 0.4, y + 0.4, z + 0.7);
    this.render();
  }

  update(dt: number): void {
    this.time += dt;
  }

  render(): void {
    const p = worldToScreen(this.x, this.y, this.z);
    this.sprite
      .setVisible(!this.taken)
      .setPosition(p.x, p.y - 12 - (this.kind === 'gomitolo' ? 0 : 3 * Math.sin(this.time * 3)))
      .setDepth(entityDepth(this.x, this.y, this.z, 0.3, 4));
  }
}

/** The woollen bridge a yarn ball leaves behind, one cell after the other. */
export class YarnBridge {
  /** Cells laid so far. */
  laid = 0;
  private rolled = 0;
  private drawn: Phaser.GameObjects.Graphics[] = [];
  private ball: Phaser.GameObjects.Image;

  constructor(
    private scene: Phaser.Scene,
    private world: CollisionWorld,
    readonly def: PowerDef,
    private z: number,
  ) {
    this.ball = scene.add.image(0, 0, ...tex(scene, thingKey('gomitolo')));
    onRelayout(scene, () => this.draw());
    this.render();
  }

  get done(): boolean {
    return this.laid === this.def.cells!.length;
  }

  update(dt: number): void {
    if (this.done) return;
    this.rolled = Math.min(this.def.cells!.length, this.rolled + dt * YARN_SPEED);
    while (this.laid < Math.floor(this.rolled + 1e-6)) {
      const [x, y] = this.def.cells![this.laid++]!;
      this.world.addSolid(makeSolid(box(x, y, this.z - THICKNESS, x + 1, y + 1, this.z)));
      this.draw();
    }
  }

  private draw(): void {
    for (const g of this.drawn) g.destroy();
    const { z } = this;
    this.drawn = this.def.cells!.slice(0, this.laid).map(([x, y]) => {
      const g = this.scene.add.graphics().setDepth(cellDiagonal(x, y) * DEPTH_DIAGONAL + (z - THICKNESS) * DEPTH_Z + 2);
      const top = [worldToScreen(x, y, z), worldToScreen(x + 1, y, z), worldToScreen(x + 1, y + 1, z), worldToScreen(x, y + 1, z)];
      const drop = worldToScreen(0, 0, 0).y - worldToScreen(0, 0, THICKNESS).y;
      const low = [0, 1, 2, 3].sort((a, b) => top[b]!.y - top[a]!.y)[0]!;
      for (const n of [(low + 1) % 4, (low + 3) % 4]) {
        const [a, b] = [top[low]!, top[n]!];
        g.fillStyle(WOOL_SIDE, 1).fillPoints([a, b, { x: b.x, y: b.y + drop }, { x: a.x, y: a.y + drop }], true);
      }
      g.fillStyle(WOOL, 1).fillPoints(top, true);
      // Knitted rows.
      g.lineStyle(1.6, WOOL_LIGHT, 0.75);
      for (const k of [0.25, 0.5, 0.75]) {
        const a = worldToScreen(x + k, y + 0.06, z);
        const b = worldToScreen(x + k, y + 0.94, z);
        const c = worldToScreen(x + 0.06, y + k, z);
        const d = worldToScreen(x + 0.94, y + k, z);
        g.lineBetween(a.x, a.y, b.x, b.y).lineBetween(c.x, c.y, d.x, d.y);
      }
      if (DRAWN && THEME.outlined) g.lineStyle(2, THEME.sprite.outline, 1).strokePoints(top, true);
      return g;
    });
  }

  render(): void {
    const cells = this.def.cells!;
    const from: readonly [number, number] = [this.def.x, this.def.y];
    const at = (i: number) => (i < 0 ? from : cells[Math.min(i, cells.length - 1)]!);
    const i = Math.floor(this.rolled);
    const k = this.rolled - i;
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i);
    const x = ax + (bx - ax) * k + 0.5;
    const y = ay + (by - ay) * k + 0.5;
    const p = worldToScreen(x, y, this.z);
    // It gets smaller as it unrolls, and is all bridge at the end.
    this.ball
      .setVisible(!this.done)
      .setPosition(p.x, p.y - 10)
      .setScale(1 - 0.5 * (this.rolled / cells.length))
      .setRotation(this.rolled * 2.4)
      .setDepth(entityDepth(x, y, this.z, 0.3, 5));
  }
}
