import Phaser from 'phaser';
import { t } from '../core/i18n';
import { setupView, VIEW } from '../render/hidpi';
import { audio } from '../systems/AudioSystem';
import { assistMode, bigText, musicVolume, screenEffects, sfxVolume, showGhost } from '../systems/settings';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

interface Item {
  label: string;
  help: string;
  value(): string;
  /** dir: -1 left, +1 right, 0 confirm. */
  change(dir: -1 | 0 | 1): void;
}

const bar = (n: number) => `◀ ${'■'.repeat(n)}${'□'.repeat(10 - n)} ▶ ${String(n).padStart(2)}`;

/** Audio volumes and accessibility options. Opened from the main menu. */
export class SettingsScene extends Phaser.Scene {
  items: Item[] = [];
  private texts: Phaser.GameObjects.Text[] = [];
  private helpText!: Phaser.GameObjects.Text;
  cursor = 0;
  private nav!: MenuNav;

  constructor() {
    super('Settings');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.cursor = 0;
    audio.playMusic('menu');
    const yesNo = (on: boolean) => (on ? `◀ ${t('settings.on')} ▶` : `◀ ${t('settings.off')} ▶`);
    const flip = (f: { get(): boolean; set(v: boolean): void }) => () => f.set(!f.get());
    // Left/right step the volume; confirm steps up and wraps 10 → 0, so one button reaches any level.
    const volume = (v: { get(): number; set(n: number): void }, sample: () => void) => (dir: -1 | 0 | 1) => {
      v.set(dir === 0 ? (v.get() + 1) % 11 : v.get() + dir);
      audio.applyVolumes();
      sample();
    };
    this.items = [
      { label: t('settings.music'), help: t('settings.musicHelp'), value: () => bar(musicVolume.get()), change: volume(musicVolume, () => {}) },
      { label: t('settings.sfx'), help: t('settings.sfxHelp'), value: () => bar(sfxVolume.get()), change: volume(sfxVolume, () => audio.play('pickup')) },
      { label: t('settings.assist'), help: t('settings.assistHelp'), value: () => yesNo(assistMode.get()), change: flip(assistMode) },
      { label: t('settings.screenFx'), help: t('settings.screenFxHelp'), value: () => yesNo(screenEffects.get()), change: flip(screenEffects) },
      { label: t('settings.bigText'), help: t('settings.bigTextHelp'), value: () => yesNo(bigText.get()), change: flip(bigText) },
      { label: t('settings.ghost'), help: t('settings.ghostHelp'), value: () => yesNo(showGhost.get()), change: flip(showGhost) },
    ];

    this.add
      .text(width / 2, height * 0.1, t('settings.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);
    this.texts = this.items.map((_, i) => {
      const y = height * 0.25 + i * 42;
      const row = this.add
        .text(width / 2 - 330, y, '', { ...TEXT, fontSize: '22px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.change(i, 1));
      return row;
    });
    this.helpText = this.add
      .text(width / 2, height * 0.8, '', { ...TEXT, fontSize: '16px', color: '#cfc4dc', align: 'center', wordWrap: { width: width - 160 } })
      .setOrigin(0.5);
    this.add.text(width / 2, height * 0.94, t('settings.help'), { ...TEXT, fontSize: '14px', color: '#a89cb8' }).setOrigin(0.5);

    const back = () => {
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    this.nav = new MenuNav(this, {
      move: (d) => this.select((this.cursor + d + this.items.length) % this.items.length),
      confirm: () => this.change(this.cursor, 0),
      back,
    });
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.change(this.cursor, -1));
    kb.on('keydown-A', () => this.change(this.cursor, -1));
    kb.on('keydown-RIGHT', () => this.change(this.cursor, 1));
    kb.on('keydown-D', () => this.change(this.cursor, 1));
    this.input.gamepad?.on('down', (_p: unknown, b: Phaser.Input.Gamepad.Button) => {
      if (b.index === 14) this.change(this.cursor, -1);
      if (b.index === 15) this.change(this.cursor, 1);
    });
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private select(i: number): void {
    if (i === this.cursor) return;
    this.cursor = i;
    audio.play('select');
    this.refresh();
  }

  private change(i: number, dir: -1 | 0 | 1): void {
    audio.unlock();
    this.cursor = i;
    const item = this.items[i]!;
    item.change(dir);
    if (i >= 2) audio.play('select');
    this.refresh();
  }

  private refresh(): void {
    this.texts.forEach((txt, i) => {
      const sel = i === this.cursor;
      const it = this.items[i]!;
      txt.setText(`${sel ? '▶ ' : '  '}${it.label.padEnd(26)}${it.value()}`).setColor(sel ? '#ffd27f' : '#fff4dc');
    });
    this.helpText.setText(this.items[this.cursor]!.help);
  }
}
