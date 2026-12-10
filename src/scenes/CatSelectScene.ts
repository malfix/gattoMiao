import Phaser from 'phaser';
import { BREEDS } from '../core/breeds';
import type { PoseName } from '../core/catPose';
import { CAT_DISPLAY_SCALE, CAT_ORIGIN_Y, catHeadKey, catTextureKey, ensureCatTextures } from '../render/catArt';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { catBreed } from '../systems/settings';
import { MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
const ROW_H = 38;
const PREVIEW_SCALE = 4;
/** Preview frame time, ms. */
const FRAME_MS = 110;

/** Preview loop: [pose, frame, how many preview frames to hold]. */
const SHOWREEL: [PoseName, number, number][] = [
  ['idle', 0, 6],
  ['idle', 1, 6],
  ['blink', 0, 1],
  ['idle', 0, 4],
  ...[0, 1, 2].flatMap((): [PoseName, number, number][] => [0, 1, 2, 3].map((f): [PoseName, number, number] => ['run', f, 1])),
  ['jump', 0, 3],
  ['fall', 0, 3],
  ['idle', 0, 4],
  ['scratch', 0, 3],
  ['idle', 0, 4],
  ['dash', 0, 3],
  ['idle', 1, 4],
];
const REEL = SHOWREEL.flatMap(([p, f, n]) => Array.from({ length: n }, () => [p, f] as const));

/** Breed picker. Opened from the main menu (G). Enter / A saves, Esc / B goes back unchanged. */
export class CatSelectScene extends Phaser.Scene {
  private rows: Phaser.GameObjects.Text[] = [];
  private preview!: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.Text;
  private blurbText!: Phaser.GameObjects.Text;
  private cursor = 0;
  private reelIndex = 0;
  private leaving = false;
  private nav!: MenuNav;

  constructor() {
    super('CatSelect');
  }

  create(): void {
    const { width, height } = this.scale;
    this.leaving = false;
    this.reelIndex = 0;
    const saved = catBreed.get().id;
    this.cursor = Math.max(0, BREEDS.findIndex((b) => b.id === saved));
    for (const b of BREEDS) ensureCatTextures(this, b.id);

    this.add
      .text(width / 2, height * 0.09, 'Scegli il gatto', { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);

    const top = height * 0.2;
    const left = width * 0.07;
    this.rows = BREEDS.map((b, i) => {
      const y = top + i * ROW_H;
      this.add.image(left + 14, y + 13, catHeadKey(b.id)).setScale(CAT_DISPLAY_SCALE * 1.1);
      return this.add
        .text(left + 40, y, '', { ...TEXT, fontSize: '22px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => {
          this.select(i);
          this.confirm();
        });
    });

    const px = width * 0.67;
    const py = height * 0.58;
    this.add.image(px, py, TEX.shadow).setScale(4.2, 3).setAlpha(0.35);
    this.preview = this.add.image(px, py + 4, catTextureKey(BREEDS[this.cursor]!.id, 'idle')).setOrigin(0.5, CAT_ORIGIN_Y);
    this.nameText = this.add.text(px, height * 0.68, '', { ...TEXT, fontSize: '30px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 6 }).setOrigin(0.5, 0);
    this.blurbText = this.add
      .text(px, height * 0.77, '', { ...TEXT, fontSize: '17px', color: '#cfc4dc', align: 'center', wordWrap: { width: width * 0.48 } })
      .setOrigin(0.5, 0);
    this.add
      .text(width / 2, height * 0.95, 'Su/giù: scegli   Invio / A: conferma   Esc / B: indietro', { ...TEXT, fontSize: '14px', color: '#a89cb8' })
      .setOrigin(0.5);

    this.time.addEvent({ delay: FRAME_MS, loop: true, callback: () => this.tick() });

    this.nav = new MenuNav(this, {
      move: (d) => this.select((this.cursor + d + BREEDS.length) % BREEDS.length),
      confirm: () => this.confirm(),
      back: () => this.leave(),
      blocked: () => this.leaving,
    });
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private select(i: number): void {
    if (this.leaving || i === this.cursor) return;
    this.cursor = i;
    this.reelIndex = 0;
    audio.play('select');
    this.refresh();
    // Little hop so the change is noticed.
    this.tweens.killTweensOf(this.preview);
    this.preview.setScale(this.previewScale() * 0.85);
    this.tweens.add({ targets: this.preview, scale: this.previewScale(), duration: 180, ease: 'Back.Out' });
  }

  private confirm(): void {
    if (this.leaving) return;
    catBreed.set(BREEDS[this.cursor]!.id);
    audio.play('checkpoint');
    this.leave();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    this.scene.start('Menu');
  }

  private previewScale(): number {
    return CAT_DISPLAY_SCALE * PREVIEW_SCALE * BREEDS[this.cursor]!.size;
  }

  private tick(): void {
    const [pose, frame] = REEL[this.reelIndex % REEL.length]!;
    this.reelIndex++;
    this.preview.setTexture(catTextureKey(BREEDS[this.cursor]!.id, pose, frame));
  }

  private refresh(): void {
    const saved = catBreed.get().id;
    this.rows.forEach((t, i) => {
      const b = BREEDS[i]!;
      const selected = i === this.cursor;
      t.setText(`${selected ? '▶ ' : '  '}${b.name}${b.id === saved ? '  ✓' : ''}`).setColor(selected ? '#ffd27f' : '#fff4dc');
    });
    const b = BREEDS[this.cursor]!;
    this.nameText.setText(b.name);
    this.blurbText.setText(b.blurb);
    this.preview.setScale(this.previewScale());
    this.tick();
  }
}
