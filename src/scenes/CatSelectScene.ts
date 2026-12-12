import Phaser from 'phaser';
import { setupView, VIEW } from '../render/hidpi';
import { accessoryName, breedBlurb, breedName, t } from '../core/i18n';
import { ACCESSORIES, accessoryUnlocked, skinOf } from '../core/accessories';
import { preloadLevels, progressSummary } from './progressSummary';
import { BREEDS, breedUnlocked } from '../core/breeds';
import { progressStore } from '../systems/progressStore';
import type { CatViewName, PoseName } from '../core/catPose';
import { CAT_DISPLAY_SCALE, CAT_ORIGIN_Y, catHeadKey, catTextureKey, ensureCatHead, ensureCatTextures } from '../render/catArt';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { catAccessory, catBreed, catName } from '../systems/settings';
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
  private stars = 0;
  private accessory = 0;
  private accessoryText!: Phaser.GameObjects.Text;
  private nameLabel!: Phaser.GameObjects.Text;
  private reelIndex = 0;
  private leaving = false;
  private nav!: MenuNav;

  constructor() {
    super('CatSelect');
  }

  preload(): void {
    preloadLevels(this);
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
    ensureCatTextures(this, this.skin());

    this.add
      .text(width / 2, height * 0.09, t('cats.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);

    ({ bells: this.bells, stars: this.stars } = progressSummary(this, progressStore.get()));
    this.accessory = Math.max(0, ACCESSORIES.findIndex((a) => a.id === catAccessory.get().id));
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
    this.preview = this.add.image(px, py + 4, catTextureKey(this.skin(), 'idle')).setOrigin(0.5, CAT_ORIGIN_Y);
    this.nameLabel = this.add
      .text(px, height * 0.165, '', { ...TEXT, fontSize: '17px', color: '#cfc4dc' })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.askName());
    this.accessoryText = this.add
      .text(px, height * 0.215, '', { ...TEXT, fontSize: '17px', color: '#fff4dc' })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (ptr: Phaser.Input.Pointer) => this.changeAccessory(ptr.worldX < px ? -1 : 1));
    this.nameText = this.add.text(px, height * 0.68, '', { ...TEXT, fontSize: '30px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 6 }).setOrigin(0.5, 0);
    this.blurbText = this.add
      .text(px, height * 0.77, '', { ...TEXT, fontSize: '17px', color: '#cfc4dc', align: 'center', wordWrap: { width: width * 0.48 } })
      .setOrigin(0.5, 0);
    this.add
      .text(width / 2, height * 0.95, t('cats.help'), { ...TEXT, fontSize: '14px', color: '#a89cb8' })
      .setOrigin(0.5);

    this.time.addEvent({ delay: FRAME_MS, loop: true, callback: () => this.tick() });
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.changeAccessory(-1));
    kb.on('keydown-RIGHT', () => this.changeAccessory(1));
    kb.on('keydown-N', () => this.askName());
    this.input.gamepad?.on('down', (_p: unknown, btn: Phaser.Input.Gamepad.Button) => {
      if (btn.index === 14) this.changeAccessory(-1);
      if (btn.index === 15) this.changeAccessory(1);
    });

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
    ensureCatTextures(this, this.skin());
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
    const acc = ACCESSORIES[this.accessory]!;
    if (accessoryUnlocked(acc, this.stars, this.bells)) catAccessory.set(acc.id);
    audio.play('checkpoint');
    this.leave();
  }

  private leave(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    this.scene.start('Menu');
  }

  /** Texture family shown in the preview: breed under the cursor + accessory being tried. */
  private skin(): string {
    return skinOf(BREEDS[this.cursor]!.id, ACCESSORIES[this.accessory]!.id);
  }

  private changeAccessory(d: number): void {
    if (this.leaving) return;
    this.accessory = (this.accessory + d + ACCESSORIES.length) % ACCESSORIES.length;
    ensureCatTextures(this, this.skin());
    audio.play('select');
    this.refresh();
  }

  /** The name is typed in a browser prompt (works with keyboards and on phones). */
  private askName(): void {
    if (this.leaving) return;
    const n = window.prompt(t('cats.namePrompt'), catName.get());
    if (n === null) return;
    catName.set(n);
    this.refresh();
  }

  private previewScale(): number {
    return CAT_DISPLAY_SCALE * PREVIEW_SCALE * BREEDS[this.cursor]!.size;
  }

  private tick(): void {
    const r = REEL[this.reelIndex % REEL.length]!;
    this.reelIndex++;
    this.preview.setTexture(catTextureKey(this.skin(), r.pose, r.frame, r.view)).setFlipX(r.flip);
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
    const acc = ACCESSORIES[this.accessory]!;
    const need = acc.bells ? `🔔×${acc.bells}` : `★×${acc.stars}`;
    this.accessoryText
      .setText(accessoryUnlocked(acc, this.stars, this.bells) ? t('cats.accessory', { name: accessoryName(acc) }) : t('cats.accessoryLocked', { need }))
      .setColor(accessoryUnlocked(acc, this.stars, this.bells) ? '#fff4dc' : '#8a80a0');
    this.nameLabel.setText(catName.get() ? t('cats.name', { name: catName.get() }) : t('cats.noName'));
    this.preview.setScale(this.previewScale());
    this.tick();
  }
}
