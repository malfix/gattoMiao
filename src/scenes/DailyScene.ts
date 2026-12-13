import Phaser from 'phaser';
import { dailyNameEn, generateDaily, todayKey } from '../core/daily';
import { daysBefore, MEDAL_ICON, medalFor, streak } from '../core/dailyRecords';
import { getLang, t } from '../core/i18n';
import { formatTime } from '../core/progress';
import { newRun } from '../core/rules';
import { setupView, VIEW } from '../render/hidpi';
import { audio } from '../systems/AudioSystem';
import { dailyKey, dailyStore } from '../systems/dailyStore';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
/** Days listed: today and the ones before (all playable again). */
const DAYS = 14;
const ROWS = 9;

interface Day {
  date: string;
  name: string;
  par: number;
  best: number | null;
}

/** Today's challenge and the archive of the last two weeks, with medals and the streak. */
export class DailyScene extends Phaser.Scene {
  days: Day[] = [];
  cursor = 0;
  private rows: Phaser.GameObjects.Text[] = [];
  private info!: Phaser.GameObjects.Text;
  private nav!: MenuNav;
  private leaving = false;

  constructor() {
    super('Daily');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.leaving = false;
    this.cursor = 0;
    audio.playMusic('menu');
    const today = todayKey();
    this.days = Array.from({ length: DAYS }, (_, i) => {
      const date = daysBefore(today, i);
      const lv = generateDaily(date);
      return { date, name: getLang() === 'en' ? dailyNameEn(lv.name) : lv.name, par: lv.par ?? 60, best: dailyStore.best(date) };
    });
    const run = streak(dailyStore.dates(), today);
    this.add.text(width / 2, 40, t('daily.screen'), { ...TEXT, fontSize: '36px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 7 }).setOrigin(0.5);
    this.add.text(width / 2, 82, run > 0 ? t('daily.streak', { n: run }) : t('daily.noStreak'), { ...TEXT, fontSize: '17px', color: run > 0 ? '#ffb066' : '#cfc4dc' }).setOrigin(0.5);
    this.rows = Array.from({ length: ROWS }, (_, r) =>
      this.add
        .text(width / 2 - 380, 120 + r * 30, '', { ...TEXT, fontSize: '19px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          const i = this.top() + r;
          if (i === this.cursor) this.play();
          else this.select(i);
        }),
    );
    this.info = this.add.text(width / 2, height * 0.84, '', { ...TEXT, fontSize: '16px', color: '#cfc4dc', align: 'center' }).setOrigin(0.5);
    this.add.text(width / 2, height * 0.95, t('daily.help'), { ...TEXT, fontSize: '13px', color: '#a89cb8' }).setOrigin(0.5);
    const back = () => {
      if (this.leaving) return;
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    this.nav = new MenuNav(this, { move: (d) => this.select(this.cursor + d), confirm: () => this.play(), back, blocked: () => this.leaving });
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private top(): number {
    return Math.max(0, Math.min(this.cursor - Math.floor(ROWS / 2), this.days.length - ROWS));
  }

  private select(i: number): void {
    const n = Math.max(0, Math.min(this.days.length - 1, i));
    if (n === this.cursor) return;
    this.cursor = n;
    audio.play('select');
    this.refresh();
  }

  private play(): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    const key = dailyKey(this.days[this.cursor]!.date);
    this.registry.set('run', newRun(key));
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { levelKey: key }));
  }

  private refresh(): void {
    const top = this.top();
    this.rows.forEach((row, r) => {
      const d = this.days[top + r];
      if (!d) return void row.setText('');
      const sel = top + r === this.cursor;
      const medal = medalFor(d.best, d.par);
      const when = top + r === 0 ? t('daily.today') : d.date;
      row
        .setText(`${sel ? '▶ ' : '  '}${when.padEnd(12)}${d.name.padEnd(22)}${d.best !== null ? formatTime(d.best).padEnd(9) : '–'.padEnd(9)}${medal ? MEDAL_ICON[medal] : ''}`)
        .setColor(sel ? '#ffd27f' : '#fff4dc');
    });
    const d = this.days[this.cursor]!;
    this.info.setText(t('daily.targets', { gold: formatTime(d.par), silver: formatTime(d.par * 1.5) }));
  }
}
