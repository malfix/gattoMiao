import Phaser from 'phaser';
import { t } from '../core/i18n';
import { setupView, VIEW } from '../render/hidpi';
import { audio } from '../systems/AudioSystem';
import { analyticsEnabled, assistMode, bigButtons, bigText, colorblind, lowQuality, musicVolume, screenEffects, sfxVolume, showGhost, vibrationLevel } from '../systems/settings';
import { addBackButton, MenuNav } from './menuNav';
import { previewRumble } from '../systems/haptics';
import { decodeSave, encodeSave, saveEntries } from '../core/saveCode';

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
/** Vertical distance between two settings rows, design px. */
const ROW_PITCH = 26;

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
      { label: t('settings.colorblind'), help: t('settings.colorblindHelp'), value: () => yesNo(colorblind.get()), change: flip(colorblind) },
      { label: t('settings.bigText'), help: t('settings.bigTextHelp'), value: () => yesNo(bigText.get()), change: flip(bigText) },
      { label: t('settings.ghost'), help: t('settings.ghostHelp'), value: () => yesNo(showGhost.get()), change: flip(showGhost) },
      { label: t('settings.vibration'), help: t('settings.vibrationHelp'), value: () => bar(vibrationLevel.get()), change: volume(vibrationLevel, previewRumble) },
      { label: t('settings.bigButtons'), help: t('settings.bigButtonsHelp'), value: () => yesNo(bigButtons.get()), change: flip(bigButtons) },
      {
        label: t('settings.lowQuality'),
        help: t('settings.lowQualityHelp'),
        value: () => yesNo(lowQuality.get()),
        change: () => {
          lowQuality.set(!lowQuality.get());
          window.location.reload();
        },
      },
      { label: t('settings.analytics'), help: t('settings.analyticsHelp'), value: () => yesNo(analyticsEnabled.get()), change: flip(analyticsEnabled) },
      { label: t('settings.export'), help: t('settings.exportHelp'), value: () => '▶', change: (d) => d === 0 && void this.exportSave() },
      { label: t('settings.import'), help: t('settings.importHelp'), value: () => '▶', change: (d) => d === 0 && void this.importSave() },
    ];

    this.add
      .text(width / 2, height * 0.1, t('settings.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);
    this.texts = this.items.map((_, i) => {
      const y = height * 0.16 + i * ROW_PITCH;
      const row = this.add
        .text(width / 2 - 330, y, '', { ...TEXT, fontSize: '20px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.change(i, this.items[i]!.value() === '▶' ? 0 : 1));
      return row;
    });
    // Under the last row, growing downwards (long help texts take two or three lines).
    this.helpText = this.add
      .text(width / 2, height * 0.16 + this.items.length * ROW_PITCH + 6, '', { ...TEXT, fontSize: '16px', color: '#cfc4dc', align: 'center', wordWrap: { width: width - 160 } })
      .setOrigin(0.5, 0);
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
    if (i >= 2 && i < 10) audio.play('select');
    this.refresh();
  }

  /** Copies a save code of this browser's game and shows it (to paste on another device). */
  private async exportSave(): Promise<void> {
    const all: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      all[k] = localStorage.getItem(k)!;
    }
    const code = await encodeSave(saveEntries(all));
    void navigator.clipboard?.writeText(code).catch(() => undefined);
    window.prompt(t('settings.exportDone'), code);
  }

  /** Replaces this browser's game with the one in a pasted save code, then reloads. */
  private async importSave(): Promise<void> {
    const code = window.prompt(t('settings.importPrompt'), '');
    if (!code) return;
    let entries: Record<string, string>;
    try {
      entries = await decodeSave(code);
    } catch {
      this.helpText.setText(t('settings.importBad'));
      return;
    }
    if (!window.confirm(t('settings.importConfirm'))) return;
    for (const k of Object.keys(localStorage)) if (k.startsWith('gattoMiao.')) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
    window.location.reload();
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
