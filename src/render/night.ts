import Phaser from 'phaser';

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
export class NightMask {
  private readonly img: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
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
  }

  follow(x: number, y: number): void {
    this.img.setPosition(x, y - 12);
  }
}
