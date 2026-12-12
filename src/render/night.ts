import Phaser from 'phaser';
import { worldToScreen } from '../core/iso';

const KEY = 'night-mask';
const SIZE = 256;
/** Texture px of the fully lit centre and of the edge of the light. */
const INNER = 9;
const OUTER = 17;
/** On screen the mask is SIZE × SCALE px: wide enough to cover the view wherever the cat is. */
const SCALE = 10;
const DARK = 'rgba(8,10,28,0.88)';

/**
 * Night variant: darkness over the whole level except a soft pool of light around the cat.
 * One big image with a transparent radial hole, following the cat.
 */
interface Glow {
  target: Phaser.GameObjects.Image;
  img: Phaser.GameObjects.Image;
  alive: () => boolean;
  scale: number;
}

interface Firefly {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
  z: number;
  phase: number;
}

const FIREFLIES = 14;

export class NightMask {
  private readonly img: Phaser.GameObjects.Image;
  private glows: Glow[] = [];
  private flies: Firefly[] = [];
  private time = 0;

  /** w, d: level size in cells (fireflies wander over it). */
  constructor(
    private scene: Phaser.Scene,
    w: number,
    d: number,
  ) {
    if (!scene.textures.exists(KEY)) {
      const tex = scene.textures.createCanvas(KEY, SIZE, SIZE)!;
      const c = tex.getContext();
      const g = c.createRadialGradient(SIZE / 2, SIZE / 2, INNER, SIZE / 2, SIZE / 2, OUTER);
      g.addColorStop(0, 'rgba(8,10,28,0)');
      g.addColorStop(1, DARK);
      c.fillStyle = g;
      c.fillRect(0, 0, SIZE, SIZE);
      tex.refresh();
    }
    this.img = scene.add.image(0, 0, KEY).setScale(SCALE).setDepth(1.6e7);
    for (let i = 0; i < FIREFLIES; i++) {
      const img = scene.add.image(0, 0, 'puff').setTint(0xd8ff7a).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.65e7).setScale(0.35);
      this.flies.push({ img, x: Math.random() * w, y: Math.random() * d, z: 1.2 + Math.random() * 1.5, phase: Math.random() * 10 });
    }
  }

  /** A soft halo over `target`, above the darkness, while `alive()` holds. */
  glow(target: Phaser.GameObjects.Image, color: number, alive: () => boolean, scale = 1): void {
    const img = this.scene.add.image(0, 0, 'puff').setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(1.65e7);
    this.glows.push({ target, img, alive, scale });
  }

  follow(x: number, y: number, dt = 0): void {
    this.time += dt;
    this.img.setPosition(x, y - 12);
    for (const g of this.glows) {
      const on = g.alive() && g.target.active;
      g.img.setVisible(on);
      if (on) g.img.setPosition(g.target.x, g.target.y - 4).setScale(g.scale * (2.2 + 0.3 * Math.sin(this.time * 3))).setAlpha(0.55);
    }
    for (const f of this.flies) {
      f.x += Math.sin(this.time * 0.7 + f.phase) * dt * 0.4;
      f.y += Math.cos(this.time * 0.5 + f.phase * 1.3) * dt * 0.4;
      const p = worldToScreen(f.x, f.y, f.z + Math.sin(this.time * 2 + f.phase) * 0.2);
      f.img.setPosition(p.x, p.y).setAlpha(0.35 + 0.35 * Math.max(0, Math.sin(this.time * 2.5 + f.phase)));
    }
  }
}
