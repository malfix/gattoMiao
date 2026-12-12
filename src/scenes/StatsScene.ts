import Phaser from 'phaser';
import { LEVELS } from '../config';
import { t } from '../core/i18n';
import { formatDuration } from '../core/stats';
import { preloadLevels, progressSummary } from './progressSummary';
import { setupView, VIEW } from '../render/hidpi';
import { audio } from '../systems/AudioSystem';
import { progressStore } from '../systems/progressStore';
import { statsStore } from '../systems/statsStore';
import { catName } from '../systems/settings';
import { printStore } from '../systems/printStore';
import { dailyStore } from '../systems/dailyStore';
import { PRINTS_PER_LEVEL } from '../core/prints';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

/** Lifetime statistics and overall completion. Opened from the main menu. */
export class StatsScene extends Phaser.Scene {
  private nav!: MenuNav;
  /** Rows as [label, value], for tests. */
  rows: [string, string][] = [];

  constructor() {
    super('Stats');
  }

  preload(): void {
    preloadLevels(this);
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    audio.playMusic('menu');
    const p = progressStore.get();
    const s = statsStore.get();
    const { stars, bells, done } = progressSummary(this, p);
    const pct = Math.round(((done + stars + bells + printStore.count()) / (LEVELS.length * (5 + PRINTS_PER_LEVEL))) * 100);
    this.rows = [
      [t('stats.completion'), `${pct}%`],
      [t('stats.levels'), `${done} / ${LEVELS.length}`],
      [t('stats.stars'), `${stars} / ${LEVELS.length * 3}`],
      [t('stats.bells'), `${bells} / ${LEVELS.length}`],
      [t('stats.prints'), `${printStore.count()} / ${LEVELS.length * PRINTS_PER_LEVEL}`],
      [t('stats.daily'), String(dailyStore.days())],
      [t('stats.playTime'), formatDuration(s.playTime)],
      [t('stats.completions'), String(s.levelsCompleted)],
      [t('stats.fish'), String(s.fish)],
      [t('stats.enemies'), String(s.enemies)],
      [t('stats.crates'), String(s.crates)],
      [t('stats.jumps'), String(s.jumps)],
      [t('stats.livesLost'), String(s.livesLost)],
      [t('stats.gameOvers'), String(s.gameOvers)],
    ];

    this.add
      .text(width / 2, height * 0.1, catName.get() ? t('stats.titleNamed', { name: catName.get() }) : t('stats.title'), { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);
    this.rows.forEach(([label, value], i) => {
      const y = height * 0.19 + i * 26;
      const first = i < 6;
      this.add.text(width / 2 - 250, y, label, { ...TEXT, fontSize: '20px', color: first ? '#ffd27f' : '#cfc4dc' });
      this.add.text(width / 2 + 250, y, value, { ...TEXT, fontSize: '20px', color: '#fff4dc' }).setOrigin(1, 0);
    });
    this.add.text(width / 2, height * 0.94, t('stats.help'), { ...TEXT, fontSize: '14px', color: '#a89cb8' }).setOrigin(0.5);

    const back = () => {
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    this.nav = new MenuNav(this, { move: () => {}, confirm: back, back });
  }

  update(): void {
    this.nav.update();
  }
}
