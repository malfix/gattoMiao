import type Phaser from 'phaser';
import { THEME } from '../render/cartoon/theme';
import { DRAWN } from '../render/style';
import { DISPLAY_FONT, displaySize } from '../ui/font';

/** Above the world, the mood tint and the night; under the cat's own balloon. */
const DEPTH = 1.95e7;
const WIDTH = 210;
const INK = DRAWN ? parseInt(THEME.ink.slice(1), 16) : 0x2b2118;

/** What a friend says: a white balloon with its tail at (0, 0). */
export class Speech {
  readonly box: Phaser.GameObjects.Container;

  constructor(
    private scene: Phaser.Scene,
    name: string,
    text: string,
  ) {
    const font = DRAWN ? DISPLAY_FONT : { fontFamily: 'system-ui, sans-serif' };
    const label = scene.add.text(0, 0, text, { ...font, fontSize: `${displaySize(14)}px`, color: '#2b2118', align: 'center', wordWrap: { width: WIDTH } }).setOrigin(0.5, 1);
    const who = scene.add.text(0, 0, name, { ...font, fontSize: `${displaySize(12)}px`, color: '#b4472e' }).setOrigin(0.5, 1);
    const w = Math.max(label.width, who.width) + 22;
    const h = label.height + who.height + 12;
    label.setPosition(0, -14);
    who.setPosition(0, -14 - label.height);
    const g = scene.add.graphics();
    for (const [grow, color] of [[2, INK], [0, 0xfffdf4]] as const) {
      g.fillStyle(color, 1).fillRoundedRect(-w / 2 - grow, -h - 8 - grow, w + 2 * grow, h + 2 * grow, 10 + grow);
      g.fillTriangle(-7 - grow, -9, 7 + grow, -9, 0, grow * 1.5);
    }
    this.box = scene.add.container(0, 0, [g, label, who]).setDepth(DEPTH).setScale(0.3).setAlpha(0);
    scene.tweens.add({ targets: this.box, scale: 1, alpha: 1, duration: 180, ease: 'Back.Out' });
  }

  destroy(): void {
    this.scene.tweens.killTweensOf(this.box);
    this.box.destroy();
  }
}
