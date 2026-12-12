import Phaser from 'phaser';
import { setupView, VIEW } from '../render/hidpi';
import { breedBlurb, breedName, t } from '../core/i18n';
import { BREEDS, breedUnlocked } from '../core/breeds';
import { bellCount } from '../core/progress';
import { LEVELS } from '../config';
import { progressStore } from '../systems/progressStore';
import type { CatViewName, PoseName } from '../core/catPose';
import { CAT_DISPLAY_SCALE, CAT_ORIGIN_Y, catHeadKey, catTextureKey, ensureCatHead, ensureCatTextures } from '../render/catArt';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { catBreed } from '../systems/settings';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
const ROW_H = 30;
const PREVIEW_SCALE = 4;
/** Preview frame time, ms. */
const FRAME_MS = 110;

interface ReelFrame {
  pose: PoseName;
  frame: number;
  view: CatViewName;
  flip: boolean;
}

/** The 8 screen directions clockwise from "right", as drawn view + mirror. */
const TURNTABLE: [CatViewName, boolean][] = [
  ['side', false],
  ['front34', false],
  ['front', false],
  ['front34', true],
  ['side', true],
  ['back34', true],
  ['back', false],
  ['back34', false],
];

/** Preview loop: idle and moves from the side, then a run turning through all 8 directions. */
const REEL: ReelFrame[] = [
  ...([
    ['idle', 0, 6],
    ['idle', 1, 6],
    ['blink', 0, 1],
    ['idle', 0, 4],
    ['jump', 0, 3],
    ['fall', 0, 3],
    ['idle', 0, 3],
    ['scratch', 0, 3],
    ['idle', 0, 3],
    ['dash', 0, 3],
    ['idle', 0, 3],
    ['sit', 0, 6],
    ['sit', 1, 6],
    ['sleep', 0, 8],
    ['sleep', 1, 8],
  ] as [PoseName, number, number][]).flatMap(([pose, frame, n]) =>
    Array.from({ length: n }, (): ReelFrame => ({ pose, frame, view: 'side', flip: false })),
  ),
  ...TURNTABLE.flatMap(([view, flip]) =>
    [0, 1, 2, 3, 0, 1, 2, 3].map((frame): ReelFrame => ({ pose: 'run', frame, view, flip })),
  ),
];

/** Breed picker. Opened from the main menu (G). Enter / A saves, Esc / B goes back unchanged. */
export class CatSelectScene extends Phaser.Scene {
  private rows: Phaser.GameObjects.Text[] = [];
  private preview!: Phaser.GameObjects.Image;
  private nameText!: Phaser.GameObjects.Text;
  private blurbText!: Phaser.GameObjects.Text;
  private cursor = 0;
  private bells = 0;
  private reelIndex = 0;
  private leaving = false;
  private nav!: MenuNav;

  constructor() {
    super('CatSelect');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.leaving = false;
    this.reelIndex = 0;
    audio.playMusic('menu');
    const saved = catBreed.get().id;
    this.cursor = Math.max(0, BREEDS.findIndex((b) => b.id === saved));
    for (const b of BREEDS) ensureCatHead(this, b.id);
    ensureCatTextures(this, BREEDS[this.cursor]!.id);

    this.add
      .text(width / 2, height * 0.09, t('cats.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);

    this.bells = bellCount(progressStore.get(), LEVELS);
    const top = height * 0.18;
    const left = width * 0.07;
    this.rows = BREEDS.map((b, i) => {
      const y = top + i * ROW_H;
      const head = this.add.image(left + 14, y + 11, catHeadKey(b.id)).setScale(CAT_DISPLAY_SCALE);
      if (!breedUnlocked(b, this.bells)) head.setTintFill(0x3a3446);
      return this.add
        .text(left + 40, y, '', { ...TEXT, fontSize: '20px' })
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
      .text(width / 2, height * 0.95, t('cats.help'), { ...TEXT, fontSize: '14px', color: '#a89cb8' })
      .setOrigin(0.5);

    this.time.addEvent({ delay: FRAME_MS, loop: true, callback: () => this.tick() });

    addBackButton(this, () => this.leave());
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
    ensureCatTextures(this, BREEDS[i]!.id);
    audio.play('select');
    this.refresh();
    // Little hop so the change is noticed.
    this.tweens.killTweensOf(this.preview);
    this.preview.setScale(this.previewScale() * 0.85);
    this.tweens.add({ targets: this.preview, scale: this.previewScale(), duration: 180, ease: 'Back.Out' });
  }

  private confirm(): void {
    if (this.leaving) return;
    if (!breedUnlocked(BREEDS[this.cursor]!, this.bells)) {
      audio.play('tink');
      this.tweens.add({ targets: this.blurbText, x: this.blurbText.x + 6, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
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
    const r = REEL[this.reelIndex % REEL.length]!;
    this.reelIndex++;
    this.preview.setTexture(catTextureKey(BREEDS[this.cursor]!.id, r.pose, r.frame, r.view)).setFlipX(r.flip);
  }

  private refresh(): void {
    const saved = catBreed.get().id;
    this.rows.forEach((row, i) => {
      const b = BREEDS[i]!;
      const selected = i === this.cursor;
      const open = breedUnlocked(b, this.bells);
      const label = open ? breedName(b) : `🔒 🔔×${b.bells}`;
      row.setText(`${selected ? '▶ ' : '  '}${label}${b.id === saved ? '  ✓' : ''}`).setColor(!open ? '#8a80a0' : selected ? '#ffd27f' : '#fff4dc');
    });
    const b = BREEDS[this.cursor]!;
    const open = breedUnlocked(b, this.bells);
    this.nameText.setText(open ? breedName(b) : '???');
    this.blurbText.setText(open ? breedBlurb(b) : t('cats.locked', { n: b.bells ?? 0, have: this.bells }));
    if (open) this.preview.clearTint();
    else this.preview.setTintFill(0x2b2533);
    this.preview.setScale(this.previewScale());
    this.tick();
  }
}
