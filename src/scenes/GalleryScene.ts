import Phaser from 'phaser';
import { t } from '../core/i18n';
import { codeFromText, codeId, decodeLevel } from '../core/levelCode';
import { formatTime } from '../core/progress';
import { newRun } from '../core/rules';
import { EDITOR_KEY } from '../editor/model';
import { parseLevel } from '../level/loader';
import type { LevelData } from '../level/schema';
import { setupView, VIEW } from '../render/hidpi';
import { audio } from '../systems/AudioSystem';
import { galleryKey, galleryStore, shareLink } from '../systems/galleryStore';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
const ROWS = 9;

/** Validates a share code and adds its level to the gallery. Returns the entry id, or null. */
export async function importLevelCode(code: string): Promise<string | null> {
  try {
    const raw = (await decodeLevel(code)) as LevelData;
    parseLevel(raw);
    return galleryStore.add(codeId(code), code, raw).id;
  } catch {
    return null;
  }
}

/** Levels received through share links: play, copy the link again, edit, delete, paste new ones. */
export class GalleryScene extends Phaser.Scene {
  private rows: Phaser.GameObjects.Text[] = [];
  private status!: Phaser.GameObjects.Text;
  private emptyText!: Phaser.GameObjects.Text;
  cursor = 0;
  private nav!: MenuNav;
  private leaving = false;

  constructor() {
    super('Gallery');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.leaving = false;
    this.cursor = 0;
    audio.playMusic('menu');
    this.add
      .text(width / 2, height * 0.1, t('gallery.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);
    this.rows = Array.from({ length: ROWS }, (_, i) =>
      this.add
        .text(width / 2 - 380, height * 0.22 + i * 32, '', { ...TEXT, fontSize: '20px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => (i === this.cursor ? this.play() : this.move(i - this.cursor))),
    );
    this.emptyText = this.add
      .text(width / 2, height * 0.45, t('gallery.empty'), { ...TEXT, fontSize: '18px', color: '#cfc4dc', align: 'center', lineSpacing: 8 })
      .setOrigin(0.5);
    this.status = this.add.text(width / 2, height * 0.84, '', { ...TEXT, fontSize: '18px', color: '#9ff59f' }).setOrigin(0.5);
    this.add.text(width / 2, height * 0.94, t('gallery.help'), { ...TEXT, fontSize: '13px', color: '#a89cb8' }).setOrigin(0.5);

    const back = () => {
      if (this.leaving) return;
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    this.nav = new MenuNav(this, { move: (d) => this.move(d), confirm: () => this.play(), back, blocked: () => this.leaving });
    const kb = this.input.keyboard!;
    kb.on('keydown-P', () => void this.paste());
    kb.on('keydown-C', () => this.copy());
    kb.on('keydown-E', () => this.edit());
    kb.on('keydown-DELETE', () => this.remove());
    kb.on('keydown-BACKSPACE', () => this.remove());
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private get entries() {
    return galleryStore.list();
  }

  private move(d: number): void {
    const n = this.entries.length;
    if (!n) return;
    this.cursor = (this.cursor + d + n) % n;
    audio.play('select');
    this.status.setText('');
    this.refresh();
  }

  private play(): void {
    const e = this.entries[this.cursor];
    if (!e || this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.registry.set('run', newRun(galleryKey(e.id)));
    this.scene.start('Game', { levelKey: galleryKey(e.id) });
  }

  private async paste(): Promise<void> {
    const text = window.prompt(t('gallery.paste'), '');
    if (!text) return;
    const code = codeFromText(text);
    const id = code ? await importLevelCode(code) : null;
    if (!id) {
      this.status.setColor('#ff9f9f').setText(t('gallery.bad'));
      return;
    }
    this.cursor = 0;
    this.status.setColor('#9ff59f').setText(t('gallery.added', { name: galleryStore.get(id)!.name }));
    this.refresh();
  }

  private copy(): void {
    const e = this.entries[this.cursor];
    if (!e) return;
    void navigator.clipboard?.writeText(shareLink(e.code));
    this.status.setColor('#9ff59f').setText(t('gallery.copied'));
  }

  private edit(): void {
    const e = this.entries[this.cursor];
    if (!e) return;
    localStorage.setItem(EDITOR_KEY, JSON.stringify(e.level));
    window.location.href = `${window.location.pathname}?editor`;
  }

  private remove(): void {
    const e = this.entries[this.cursor];
    if (!e) return;
    galleryStore.remove(e.id);
    this.cursor = Math.max(0, Math.min(this.cursor, this.entries.length - 1));
    this.status.setColor('#cfc4dc').setText(t('gallery.deleted'));
    this.refresh();
  }

  private refresh(): void {
    const list = this.entries;
    this.emptyText.setVisible(list.length === 0);
    // Scroll so the cursor stays visible.
    const first = Math.max(0, Math.min(this.cursor - Math.floor(ROWS / 2), list.length - ROWS));
    this.rows.forEach((row, i) => {
      const e = list[first + i];
      if (!e) return void row.setText('');
      const sel = first + i === this.cursor;
      const best = e.bestTime !== undefined ? `✓ ${formatTime(e.bestTime)}` : '';
      row.setText(`${sel ? '▶ ' : '  '}${e.name.slice(0, 28).padEnd(30)}${best}`).setColor(sel ? '#ffd27f' : '#fff4dc');
    });
  }
}
