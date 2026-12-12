import Phaser from 'phaser';
import { LEVELS } from '../config';
import { BREEDS } from '../core/breeds';
import { breedBlurb, breedName, t } from '../core/i18n';
import { PRINTS_PER_LEVEL, PRINTS_PER_PAGE } from '../core/prints';
import { CAT_DISPLAY_SCALE, catHeadKey, ensureCatHead } from '../render/catArt';
import { setupView, VIEW } from '../render/hidpi';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { printStore } from '../systems/printStore';
import { addBackButton } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
const COLS = 7;
const CARD_W = 112;
const CARD_H = 124;

interface Page {
  title: string;
  text: string;
  need: number;
  draw(x: number, y: number, open: boolean): void;
}

/**
 * The explorer's album: a card per breed, unlocked every PRINTS_PER_PAGE paw prints, and a diploma
 * for finding all of them. Arrows choose a card; its story shows below.
 */
export class AlbumScene extends Phaser.Scene {
  cursor = 0;
  pages: Page[] = [];
  private frames: Phaser.GameObjects.Rectangle[] = [];
  private info!: Phaser.GameObjects.Text;
  private count = 0;

  constructor() {
    super('Album');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    audio.playMusic('menu');
    this.count = printStore.count();
    const total = LEVELS.length * PRINTS_PER_LEVEL;
    this.pages = [
      ...BREEDS.map((b, i): Page => ({
        title: breedName(b),
        text: breedBlurb(b),
        need: (i + 1) * PRINTS_PER_PAGE,
        draw: (x, y, open) => {
          ensureCatHead(this, b.id);
          const img = this.add.image(x, y - 14, catHeadKey(b.id)).setScale(CAT_DISPLAY_SCALE * 3.2);
          if (!open) img.setTintFill(0x3a3446);
        },
      })),
      {
        title: t('album.diploma'),
        text: t('album.diplomaText'),
        need: total,
        draw: (x, y, open) => {
          const img = this.add.image(x, y - 14, ...tex(this, TEX.paw)).setScale(3.4);
          if (!open) img.setTintFill(0x3a3446);
        },
      },
    ];
    this.add
      .text(width / 2, 40, t('album.title', { n: this.count, total }), { ...TEXT, fontSize: '32px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 6 })
      .setOrigin(0.5);
    const left = (width - COLS * (CARD_W + 10)) / 2 + CARD_W / 2;
    this.frames = this.pages.map((p, i) => {
      const x = left + (i % COLS) * (CARD_W + 10);
      const y = 140 + Math.floor(i / COLS) * (CARD_H + 14);
      const open = this.count >= p.need;
      const frame = this.add
        .rectangle(x, y, CARD_W, CARD_H, open ? 0x3a3446 : 0x26222f)
        .setStrokeStyle(2, 0x4a4458)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.select(i));
      p.draw(x, y, open);
      this.add
        .text(x, y + 40, open ? p.title : `🐾 ${p.need}`, { ...TEXT, fontSize: open ? '12px' : '14px', align: 'center', color: open ? '#fff4dc' : '#8a80a0', wordWrap: { width: CARD_W - 8 } })
        .setOrigin(0.5);
      return frame;
    });
    this.info = this.add
      .text(width / 2, height * 0.83, '', { ...TEXT, fontSize: '16px', color: '#cfc4dc', align: 'center', wordWrap: { width: width - 140 } })
      .setOrigin(0.5);
    this.add.text(width / 2, height * 0.95, t('album.help'), { ...TEXT, fontSize: '13px', color: '#a89cb8' }).setOrigin(0.5);

    const back = () => {
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.cursor - 1));
    kb.on('keydown-RIGHT', () => this.select(this.cursor + 1));
    kb.on('keydown-UP', () => this.select(this.cursor - COLS));
    kb.on('keydown-DOWN', () => this.select(this.cursor + COLS));
    kb.on('keydown-ESC', back);
    kb.on('keydown-ENTER', back);
    this.input.gamepad?.on('down', (_p: unknown, b: Phaser.Input.Gamepad.Button) => {
      if (b.index === 14) this.select(this.cursor - 1);
      else if (b.index === 15) this.select(this.cursor + 1);
      else if (b.index === 12) this.select(this.cursor - COLS);
      else if (b.index === 13) this.select(this.cursor + COLS);
      else if (b.index === 1) back();
    });
    this.refresh();
  }

  private select(i: number): void {
    const n = Math.max(0, Math.min(this.pages.length - 1, i));
    if (n === this.cursor) return;
    this.cursor = n;
    audio.play('select');
    this.refresh();
  }

  private refresh(): void {
    this.frames.forEach((f, i) => f.setStrokeStyle(i === this.cursor ? 3 : 2, i === this.cursor ? 0xffd27f : 0x4a4458));
    const p = this.pages[this.cursor]!;
    this.info.setText(this.count >= p.need ? `${p.title}\n${p.text}` : t('album.locked', { n: p.need - this.count }));
  }
}
