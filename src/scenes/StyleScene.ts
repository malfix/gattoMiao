import Phaser from 'phaser';
import { t } from '../core/i18n';
import { setupView, VIEW } from '../render/hidpi';
import { GRAPHICS_STYLES, STYLE, STYLE_KEY, styleChosen, type GraphicsStyle } from '../render/style';
import { audio } from '../systems/AudioSystem';
import { storage } from '../systems/storage';
import { ROUNDED_FONT } from './menu/logo';
import { addBackButton, MenuNav } from './menuNav';

const UI = { fontFamily: ROUNDED_FONT, color: '#fff4dc' };
const CARD_W = 400;
const CARD_H = 300;
const GAP = 40;
const previewKey = (s: GraphicsStyle) => `style-preview-${s}`;

/**
 * Choice of the graphics style: shown once before the menu, then from "More…". Two pictures of the
 * same spot of level 1 (public/style/). Another style than the current one reloads the page.
 */
export class StyleScene extends Phaser.Scene {
  cursor = 0;
  private frames!: Phaser.GameObjects.Graphics;
  private nav!: MenuNav;
  private done = false;

  constructor() {
    super('Style');
  }

  preload(): void {
    for (const s of GRAPHICS_STYLES) if (!this.textures.exists(previewKey(s))) this.load.image(previewKey(s), `./style/${s}.jpg`);
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.done = false;
    this.cursor = GRAPHICS_STYLES.indexOf(STYLE);
    this.add.text(width / 2, 62, t('style.title'), { ...UI, fontSize: '34px', fontStyle: 'bold', color: '#ffd27f' }).setOrigin(0.5);
    this.frames = this.add.graphics();
    GRAPHICS_STYLES.forEach((s, i) => {
      const { x, y } = this.card(i);
      this.add.image(x, y - 22, previewKey(s)).setDisplaySize(CARD_W - 16, CARD_H - 60);
      this.add.text(x, y + CARD_H / 2 - 26, t(`style.${s}`), { ...UI, fontSize: '22px', fontStyle: 'bold' }).setOrigin(0.5);
      this.add
        .zone(x, y, CARD_W, CARD_H)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerup', () => {
          this.select(i);
          this.choose();
        });
    });
    this.add.text(width / 2, height - 48, t('style.help'), { ...UI, fontSize: '16px', color: '#cfc4dc' }).setOrigin(0.5);

    const back = () => {
      if (this.done || !styleChosen()) return; // the first time there is no menu to go back to yet
      audio.play('select');
      this.scene.start('Menu');
    };
    if (styleChosen()) addBackButton(this, back);
    const step = (d: number) => this.select((this.cursor + d + GRAPHICS_STYLES.length) % GRAPHICS_STYLES.length);
    this.nav = new MenuNav(this, {
      move: step,
      confirm: () => this.choose(),
      back,
      padButton: (index) => {
        if (index !== 14 && index !== 15) return false;
        step(index === 14 ? -1 : 1);
        return true;
      },
    });
    const kb = this.input.keyboard!;
    for (const k of ['LEFT', 'A']) kb.on(`keydown-${k}`, () => step(-1));
    for (const k of ['RIGHT', 'D']) kb.on(`keydown-${k}`, () => step(1));
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private card(i: number): { x: number; y: number } {
    return { x: VIEW.width / 2 + (i - (GRAPHICS_STYLES.length - 1) / 2) * (CARD_W + GAP), y: VIEW.height / 2 + 6 };
  }

  private select(i: number): void {
    if (this.done || i === this.cursor) return;
    this.cursor = i;
    audio.play('select');
    this.refresh();
  }

  private choose(): void {
    if (this.done) return;
    this.done = true;
    audio.unlock();
    audio.play('select');
    const s = GRAPHICS_STYLES[this.cursor]!;
    storage.set(STYLE_KEY, s);
    if (s !== STYLE) {
      window.location.reload();
      return;
    }
    this.registry.set('tapped', true); // this tap already unlocked the audio
    this.scene.start('Menu');
  }

  private refresh(): void {
    const g = this.frames.clear();
    GRAPHICS_STYLES.forEach((_, i) => {
      const { x, y } = this.card(i);
      const on = i === this.cursor;
      g.fillStyle(on ? 0x4a4458 : 0x26222f, 1).fillRoundedRect(x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H, 14);
      g.lineStyle(on ? 4 : 2, on ? 0xffd27f : 0x4a4458, 1).strokeRoundedRect(x - CARD_W / 2, y - CARD_H / 2, CARD_W, CARD_H, 14);
    });
  }
}
