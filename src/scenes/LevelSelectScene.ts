import Phaser from 'phaser';
import { preloadLevels } from './progressSummary';
import { setupView, VIEW } from '../render/hidpi';
import { levelName, t } from '../core/i18n';
import { LEVELS } from '../config';
import { bellCount, formatTime, isUnlocked, levelStars, starCount, starString } from '../core/progress';
import { newRun } from '../core/rules';
import { fishTotal, parseLevel } from '../level/loader';
import { audio } from '../systems/AudioSystem';
import { progressStore } from '../systems/progressStore';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
/** Rows shown at once (the list scrolls). */
const VISIBLE = 9;

interface Entry {
  key: string;
  name: string;
  fish: number;
  par: number | null;
}

/** Lists the levels with saved records; locked levels cannot be picked. */
export class LevelSelectScene extends Phaser.Scene {
  private entries: Entry[] = [];
  private rows: Phaser.GameObjects.Text[] = [];
  private status!: Phaser.GameObjects.Text;
  private starsText!: Phaser.GameObjects.Text;
  private cursor = 0;
  /** First entry shown in the row window. */
  private top = 0;
  private nav!: MenuNav;
  private leaving = false;

  constructor() {
    super('LevelSelect');
  }

  preload(): void {
    // Already-cached levels are skipped by the loader.
    preloadLevels(this);
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.leaving = false;
    audio.playMusic('menu');
    this.entries = LEVELS.map((key, i) => {
      try {
        const level = parseLevel(this.cache.json.get(key));
        return { key, name: levelName(key, level.name), fish: fishTotal(level), par: level.par };
      } catch {
        return { key, name: t('levels.fallbackName', { n: i + 1 }), fish: 0, par: null };
      }
    });

    this.add
      .text(width / 2, height * 0.12, t('levels.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);
    this.add
      .text(width / 2 - 400, height * 0.21, t('levels.header'), { ...TEXT, fontSize: '20px', color: '#a89cb8' });
    // Touch / mouse: tap a row to select it, tap the selected row to play.
    // A window of VISIBLE rows that scrolls with the cursor.
    this.rows = Array.from({ length: Math.min(VISIBLE, this.entries.length) }, (_, r) =>
      this.add
        .text(width / 2 - 400, height * 0.27 + r * 31, '', { ...TEXT, fontSize: '20px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          const i = this.top + r;
          if (i === this.cursor) this.play();
          else this.move(i - this.cursor);
        }),
    );
    this.starsText = this.add.text(width / 2, height * 0.77, '', { ...TEXT, fontSize: '16px', color: '#cfc4dc', align: 'center' }).setOrigin(0.5);
    this.status = this.add.text(width / 2, height * 0.86, '', { ...TEXT, fontSize: '18px', color: '#ff9f9f' }).setOrigin(0.5);
    this.add
      .text(width / 2, height * 0.94, t('levels.help'), { ...TEXT, fontSize: '14px', color: '#a89cb8' })
      .setOrigin(0.5);

    // Start on the first level not completed yet (or the last one).
    const progress = progressStore.get();
    const firstOpen = this.entries.findIndex((e) => !(e.key in progress.levels));
    this.cursor = firstOpen >= 0 ? firstOpen : this.entries.length - 1;

    addBackButton(this, () => this.back());
    this.nav = new MenuNav(this, {
      move: (d) => this.move(d),
      confirm: () => this.play(),
      back: () => this.back(),
      blocked: () => this.leaving,
    });
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private move(delta: number): void {
    this.cursor = (this.cursor + delta + this.entries.length) % this.entries.length;
    this.status.setText('');
    audio.play('select');
    this.refresh();
  }

  private play(): void {
    const entry = this.entries[this.cursor]!;
    audio.unlock();
    if (!isUnlocked(progressStore.get(), LEVELS, entry.key)) {
      this.status.setText(t('levels.lockedMsg'));
      return;
    }
    this.leaving = true;
    audio.play('select');
    this.registry.set('run', newRun(entry.key));
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('Game', { levelKey: entry.key }),
    );
  }

  private back(): void {
    if (this.leaving) return;
    audio.play('select');
    this.scene.start('Menu');
  }

  private refresh(): void {
    const progress = progressStore.get();
    this.top = Math.max(0, Math.min(this.cursor - Math.floor(VISIBLE / 2), this.entries.length - VISIBLE));
    this.rows.forEach((row, r) => {
      const i = this.top + r;
      const e = this.entries[i]!;
      const selected = i === this.cursor;
      const unlocked = isUnlocked(progress, LEVELS, e.key);
      const rec = progress.levels[e.key];
      const num = `${i + 1}`.padEnd(4);
      const stars = starString(levelStars(rec, e.fish, e.par));
      const label = unlocked
        ? `${num}${e.name.padEnd(21)}${(rec ? `${rec.bestFish}/${e.fish}` : `–/${e.fish}`).padEnd(8)}${(rec ? formatTime(rec.bestTime) : '–').padEnd(10)}${stars}${rec?.bell ? '  🔔' : ''}`
        : `${num}${t('levels.locked').padEnd(21)}`;
      row
        .setText(`${selected ? '▶ ' : '  '}${label}`)
        .setColor(!unlocked ? '#6f6680' : selected ? '#ffd27f' : '#fff4dc');
    });
    const e = this.entries[this.cursor]!;
    const total = this.entries.reduce((n, x) => n + starCount(levelStars(progress.levels[x.key], x.fish, x.par)), 0);
    const goals = [
      t('levels.goalFish', { n: e.fish }),
      e.par !== null ? t('levels.goalTime', { time: formatTime(e.par) }) : null,
      t('levels.goalNoHit'),
    ].filter(Boolean);
    const bells = bellCount(progress, LEVELS);
    this.starsText.setText(`${goals.join('    ')}\n${t('levels.totalStars', { n: total, total: this.entries.length * 3 })}    🔔 ${bells} / ${LEVELS.length}`);
  }
}
