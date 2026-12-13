import Phaser from 'phaser';
import { entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { gustComing, gustFactor } from '../core/mechanics';
import type { WindDef } from '../level/schema';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';

interface Leaf {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  z: number;
  life: number;
  spin: number;
}

/** Leaves per second per cell of wind area at full gust. */
const LEAF_RATE = 0.9;
const LEAF_LIFE = 1.4;

/** Shows a wind area: leaves swirling along it, stirring just before a gust (the push is core/mechanics.ts). */
export class Wind {
  private leaves: Leaf[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  private spawnAcc = 0;

  constructor(
    private scene: Phaser.Scene,
    readonly def: WindDef,
    private surface: (x: number, y: number) => number,
  ) {}

  /** t = level clock (s). Returns true on the step a gust starts blowing (for the whoosh). */
  update(dt: number, t: number): boolean {
    const w = this.def;
    const f = gustFactor(w, t);
    const started = w.off > 0 && f > 0 && gustFactor(w, t - dt) === 0;
    const rate = gustComing(w, t) ? Math.max(0.15, f) * LEAF_RATE * w.w * w.d : 0;
    this.spawnAcc += rate * dt;
    while (this.spawnAcc >= 1) {
      this.spawnAcc -= 1;
      this.spawn();
    }
    const speed = Math.max(0.6, f * w.strength) * 1.4;
    for (let i = this.leaves.length - 1; i >= 0; i--) {
      const l = this.leaves[i]!;
      l.life -= dt;
      l.x += w.dx * speed * dt;
      l.y += w.dy * speed * dt;
      // Updrafts carry the leaves up instead.
      l.z += w.up !== undefined ? 2.4 * dt : Math.sin(l.life * 6 + l.spin) * 0.4 * dt;
      if (l.life <= 0) {
        l.img.setVisible(false);
        this.pool.push(l.img);
        this.leaves.splice(i, 1);
        continue;
      }
      const p = worldToScreen(l.x, l.y, l.z);
      if (w.smoke) l.img.setScale(1 + (LEAF_LIFE - l.life) * 1.6);
      l.img
        .setPosition(p.x, p.y)
        .setAngle(w.smoke ? 0 : l.life * 300 * l.spin)
        .setAlpha(Math.min(1, l.life * 3, (LEAF_LIFE - l.life) * 4))
        .setDepth(entityDepth(l.x, l.y, l.z, 0, 9));
    }
    return started;
  }

  private spawn(): void {
    const w = this.def;
    const x = w.x + Math.random() * w.w;
    const y = w.y + Math.random() * w.d;
    const z = this.surface(x, y) + 0.2 + Math.random() * 0.9;
    const img = this.pool.pop() ?? (w.smoke ? this.scene.add.image(0, 0, 'puff').setTint(0xb8b4c0) : this.scene.add.image(0, 0, ...tex(this.scene, TEX.leaf)));
    img.setVisible(true);
    this.leaves.push({ img, x, y, z, life: LEAF_LIFE * (0.7 + Math.random() * 0.3), spin: Math.random() < 0.5 ? -1 : 1 });
  }
}
