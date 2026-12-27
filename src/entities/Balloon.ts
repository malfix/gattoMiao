import type Phaser from 'phaser';
import { THEME } from '../render/cartoon/theme';
import { DISPLAY_FONT } from '../ui/font';

/** Above the world, the mood tint and the night. */
const DEPTH = 2e7;
const HOLD = 1100;
/** Where the tail points, px from the cat's feet. */
const MOUTH_X = 16;
const MOUTH_Y = -34;

/** Comic style: a speech balloon that follows the cat for a moment. */
export class Balloon {
  private box: Phaser.GameObjects.Container;

  constructor(
    private scene: Phaser.Scene,
    text: string,
  ) {
    const ink = parseInt(THEME.ink.slice(1), 16);
    const label = scene.add.text(0, 0, text.toUpperCase(), { ...DISPLAY_FONT, fontSize: '24px', color: '#e2382f', padding: { x: 4, y: 2 } }).setOrigin(0.5).setAngle(-4);
    const rx = label.width / 2 + 12;
    const cx = rx - 4;
    const cy = -34;
    label.setPosition(cx, cy);
    const g = scene.add.graphics();
    // The same balloon twice: grown in ink, then in white.
    for (const [grow, color] of [[2.4, ink], [0, 0xffffff]] as const) {
      g.fillStyle(color, 1).fillEllipse(cx, cy, 2 * (rx + grow), 40 + 2 * grow, 48);
      g.fillTriangle(-grow * 1.2, grow * 1.6, 12 - grow, cy + 8, 30 + grow, cy + 12);
    }
    this.box = scene.add.container(0, 0, [g, label]).setDepth(DEPTH).setScale(0.2);
    scene.tweens.add({ targets: this.box, scale: 1, duration: 220, ease: 'Back.Out' });
    scene.tweens.add({ targets: this.box, alpha: 0, delay: HOLD, duration: 250, onComplete: () => this.destroy() });
  }

  /** Keeps the tail at the cat's mouth. */
  follow(x: number, y: number): void {
    if (this.box.active) this.box.setPosition(x + MOUTH_X, y + MOUTH_Y);
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.box);
    this.box.destroy();
  }
}
