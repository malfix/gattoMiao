import Phaser from 'phaser';
import { GAME_WIDTH, LEVELS, WORLD_SIZE } from '../config';
import { describeAction } from '../core/bindings';
import { APP_VERSION, CHANGELOG } from '../core/changelog';
import { generateDaily, todayKey } from '../core/daily';
import { MEDAL_ICON, medalFor, streak } from '../core/dailyRecords';
import { breedName, getLang, levelName, t } from '../core/i18n';
import { describeKeys, describeMove } from '../core/keyBindings';
import { PRINTS_PER_LEVEL } from '../core/prints';
import { newRun } from '../core/rules';
import { DEBUG } from '../debug';
import { parseLevel } from '../level/loader';
import { setupView, VIEW } from '../render/hidpi';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { dailyStore } from '../systems/dailyStore';
import { applyDocumentLanguage } from '../systems/documentLanguage';
import { canFullscreen, installHint, toggleFullscreen } from '../systems/fullscreen';
import { galleryStore } from '../systems/galleryStore';
import { friendStore } from '../systems/friendStore';
import { printStore } from '../systems/printStore';
import { progressStore } from '../systems/progressStore';
import { catBreed, catName, catSkin, keyBindings, language, padBindings } from '../systems/settings';
import { storage } from '../systems/storage';
import { isTouchDevice, touchInput } from '../systems/touchInput';
import { Diorama } from './menu/diorama';
import { DISPLAY_FONT, ROUNDED_FONT } from '../ui/font';
import { drawLogo } from './menu/logo';
import { MenuNav } from './menuNav';
import { preloadLevels, progressSummary } from './progressSummary';

/** Standard mapping: Y opens the options from anywhere in the menu. */
const PAD_OPTIONS = 3;
const SEEN_VERSION_KEY = 'gattoMiao.seenVersion';
const UI = { fontFamily: ROUNDED_FONT, color: '#fff4dc' };
/** Left column centre: the island sits on the right. Longer screens spread the two apart. */
const colX = () => 270 + (VIEW.width - GAME_WIDTH) * 0.35;
const islandX = () => 690 + (VIEW.width - GAME_WIDTH) * 0.6;

type Target = 'LevelSelect' | 'Map' | 'Options' | 'CatSelect' | 'Stats' | 'Settings' | 'Gallery' | 'Album' | 'Daily' | 'Style' | 'Friends';

/** Something that can have the focus: the main button, a card, "More…". */
interface Item {
  label: string;
  run(): void;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  bg: Phaser.GameObjects.Graphics;
  parts: Phaser.GameObjects.GameObject[];
  /** The main button: always warm. */
  accent?: boolean;
}

/** An entry of the "More…" panel. */
interface MoreItem {
  label: string;
  run(): void;
}

/** The level editor is a separate page mode (?editor): it reloads without the game. */
const openEditor = () => (window.location.href = `${window.location.pathname}?editor`);

/**
 * Title screen: a living island of the current world with the player's cat, the logo, a big
 * "Continue" (or "Play"), four cards (map, daily challenge, cat, album), "More…" for the rest,
 * progress at the top, the controls of the device in use at the bottom.
 */
export class MenuScene extends Phaser.Scene {
  /** Focusable items, the main button first (labels read by tests). */
  items: Item[] = [];
  private cursor = 0;
  private leaving = false;
  private nav!: MenuNav;
  private diorama?: Diorama;
  /** "Press a key" overlay on the first visit (audio can only start after a gesture). */
  private waiting = false;
  private tapCleanup?: () => void;
  private more: { panel: Phaser.GameObjects.Container; items: MoreItem[]; texts: Phaser.GameObjects.Text[]; cursor: number; confirmNew: boolean } | null = null;

  constructor() {
    super('Menu');
  }

  preload(): void {
    preloadLevels(this);
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(220, 29, 26, 36);
    this.cursor = 0;
    this.leaving = false;
    this.more = null;
    this.items = [];
    this.waiting = false;
    audio.playMusic('menu');

    const progress = progressStore.get();
    const next = LEVELS.findIndex((k) => !(k in progress.levels));
    const world = Math.floor((next >= 0 ? next : LEVELS.length - 1) / WORLD_SIZE);
    this.diorama = new Diorama(this, world, catSkin(), catBreed.get().size, islandX(), 330);
    this.diorama.cat.on('pointerdown', () => this.pet());

    drawLogo(this, colX(), 92, 56, true);
    this.drawTopBar(progress);
    this.buildItems(progress, next);
    this.drawHint();
    this.drawFooter();

    this.nav = new MenuNav(this, {
      move: (d) => (this.more ? this.moveMore(d) : this.moveRow(d)),
      confirm: () => (this.more ? this.activateMore() : this.activate(this.cursor)),
      back: () => this.closeMore(),
      blocked: () => this.leaving || this.waiting,
      padButton: (index) => {
        if (this.waiting) {
          this.dismissTap();
          return true;
        }
        if (index === 14 || index === 15) {
          if (!this.more) this.moveCol(index === 14 ? -1 : 1);
          return true;
        }
        if (index !== PAD_OPTIONS || this.leaving) return false;
        this.go('Options');
        return true;
      },
    });
    const kb = this.input.keyboard!;
    const shortcut = (key: string, fn: () => void) => kb.on(`keydown-${key}`, () => !this.waiting && !this.more && !this.leaving && fn());
    shortcut('LEFT', () => this.moveCol(-1));
    shortcut('RIGHT', () => this.moveCol(1));
    shortcut('O', () => this.go('Options'));
    shortcut('L', () => this.go('LevelSelect'));
    shortcut('P', () => this.go('Map'));
    shortcut('D', () => this.go('Daily'));
    shortcut('G', () => this.go('CatSelect'));
    shortcut('E', () => openEditor());
    shortcut('T', () => this.go('Stats'));
    shortcut('I', () => this.go('Settings'));
    shortcut('C', () => this.go('Gallery'));
    shortcut('B', () => this.go('Album'));
    shortcut('F', () => this.toggleLanguage());
    shortcut('M', () => this.toggleMute());
    shortcut('X', () => this.openMore());
    this.refresh();

    // First visit of the session: wait for a touch or a key (that unlocks the audio). Never in tests.
    if (!DEBUG && !this.registry.get('tapped')) this.showTapToStart();
  }

  update(_time: number, delta: number): void {
    this.nav.update();
    this.diorama?.update(delta / 1000);
  }

  // ---------------------------------------------------------------- layout
  private drawTopBar(progress: ReturnType<typeof progressStore.get>): void {
    const width = VIEW.width - VIEW.right;
    const { stars, bells } = progressSummary(this, progress);
    const days = streak(dailyStore.dates(), todayKey());
    const chips: [string | null, string, string][] = [
      [null, '★', `${stars}/${LEVELS.length * 3}`],
      [TEX.bell, '', `${bells}/${LEVELS.length}`],
      [TEX.paw, '', `${printStore.count()}/${LEVELS.length * PRINTS_PER_LEVEL}`],
    ];
    if (days > 0) chips.push([null, '🔥', String(days)]);
    let x = 14 + VIEW.left;
    for (const [icon, glyph, value] of chips) {
      const bg = this.add.graphics().setDepth(40);
      const label = this.add.text(0, 0, value, { ...UI, fontSize: '14px', fontStyle: 'bold' }).setDepth(41);
      const w = 30 + label.width + 10;
      bg.fillStyle(0x1d1a24, 0.72).fillRoundedRect(x, 10, w, 26, 13);
      if (icon) this.add.image(x + 15, 23, ...tex(this, icon)).setScale(icon === TEX.bell ? 0.7 : 0.85).setDepth(41);
      else this.add.text(x + 15, 23, glyph, { fontFamily: 'sans-serif', fontSize: '16px', color: glyph === '★' ? '#ffd24a' : '#ffffff' }).setOrigin(0.5).setDepth(41);
      label.setPosition(x + 28, 14);
      x += w + 6;
    }
    // Language and sound, top right.
    const pill = (px: number, text: string, onTap: () => void, event = 'pointerdown') => {
      this.add.graphics().setDepth(40).fillStyle(0x1d1a24, 0.72).fillRoundedRect(px - 24, 10, 48, 26, 13);
      this.add
        .text(px, 23, text, { ...UI, fontSize: '14px', fontStyle: 'bold' })
        .setOrigin(0.5)
        .setDepth(41)
        .setInteractive({ useHandCursor: true })
        .on(event, onTap);
    };
    pill(width - 38, getLang() === 'it' ? 'IT' : 'EN', () => this.toggleLanguage());
    pill(width - 92, '♪', () => this.toggleMute());
    // On release: browsers only allow full screen from a completed tap.
    if (canFullscreen()) pill(width - 146, '⛶', toggleFullscreen, 'pointerup');
    if (audio.muted)
      this.add
        .graphics()
        .setDepth(42)
        .lineStyle(2, 0xff8a7a, 1)
        .lineBetween(width - 100, 31, width - 84, 15);
  }

  private buildItems(progress: ReturnType<typeof progressStore.get>, next: number): void {
    const done = LEVELS.filter((k) => k in progress.levels).length;
    // Main button: carry on where the player is.
    let title = t('menu.play');
    let sub = t('menu.playSub');
    let run = () => this.startLevel(LEVELS[0]!);
    if (done > 0 && next >= 0) {
      const key = LEVELS[next]!;
      let name = t('levels.fallbackName', { n: next + 1 });
      try {
        name = levelName(key, parseLevel(this.cache.json.get(key)).name);
      } catch {
        // keep the fallback
      }
      title = t('menu.continue');
      sub = t('menu.continueSub', { n: next + 1, name });
      run = () => this.startLevel(key);
    } else if (next < 0) {
      title = t('menu.continue');
      sub = t('menu.allDone');
      run = () => this.go('Map');
    }
    this.addItem({ row: 0, col: 0, x: colX(), y: 182, w: 420, h: 62, label: title, sub, icon: '▶', run, accent: true, big: true });

    // Cards.
    const today = todayKey();
    const medal = medalFor(dailyStore.best(today), generateDaily(today).par ?? 60);
    const days = streak(dailyStore.dates(), today);
    const dailySub = medal ? `${t('menu.dailyDone')} ${MEDAL_ICON[medal]}` : days > 0 ? t('menu.dailyStreak', { n: days }) : t('menu.dailyNew');
    const name = catName.get();
    const cards: { label: string; sub: string; icon: string; key: string; run(): void }[] = [
      { label: t('menu.map'), sub: t('menu.mapSub', { done, total: LEVELS.length }), icon: '🗺️', key: 'P', run: () => this.go('Map') },
      { label: t('menu.daily'), sub: dailySub, icon: '📅', key: 'D', run: () => this.go('Daily') },
      { label: t('menu.yourCat'), sub: name || breedName(catBreed.get()), icon: '🐱', key: 'G', run: () => this.go('CatSelect') },
      { label: t('menu.albumShort'), sub: t('menu.albumSub', { n: printStore.count(), total: LEVELS.length * PRINTS_PER_LEVEL }), icon: '📖', key: 'B', run: () => this.go('Album') },
    ];
    cards.forEach((c, i) => {
      const col = i % 2;
      const row = 1 + Math.floor(i / 2);
      this.addItem({ row, col, x: colX() + (col ? 108 : -108), y: row === 1 ? 266 : 362, w: 204, h: 86, label: c.label, sub: c.sub, icon: c.icon, key: c.key, run: c.run });
    });
    this.addItem({ row: 3, col: 0, x: colX(), y: 436, w: 420, h: 42, label: t('menu.more'), sub: '', icon: '', key: 'X', run: () => this.openMore() });
  }

  private addItem(o: { row: number; col: number; x: number; y: number; w: number; h: number; label: string; sub: string; icon: string; key?: string; run(): void; accent?: boolean; big?: boolean }): void {
    const bg = this.add.graphics().setDepth(20);
    const parts: Phaser.GameObjects.GameObject[] = [bg];
    const left = o.x - o.w / 2;
    if (o.big) {
      parts.push(this.add.text(left + 28, o.y, o.icon, { ...UI, fontSize: '26px', color: '#1d1a24' }).setOrigin(0.5).setDepth(21));
      parts.push(this.add.text(left + 54, o.y - 12, o.label, { ...UI, ...DISPLAY_FONT, fontSize: '24px', color: '#1d1a24' }).setOrigin(0, 0.5).setDepth(21));
      parts.push(this.add.text(left + 54, o.y + 14, o.sub, { ...UI, fontSize: '14px', color: '#4a2e10' }).setOrigin(0, 0.5).setDepth(21));
    } else if (o.icon) {
      parts.push(this.add.text(left + 32, o.y, o.icon, { fontFamily: 'sans-serif', fontSize: '30px' }).setOrigin(0.5).setDepth(21));
      parts.push(this.add.text(left + 60, o.y - 12, o.label, { ...UI, ...DISPLAY_FONT, fontSize: '17px' }).setOrigin(0, 0.5).setDepth(21));
      parts.push(this.add.text(left + 60, o.y + 12, o.sub, { ...UI, fontSize: '13px', color: '#cfc4dc', wordWrap: { width: o.w - 68 } }).setOrigin(0, 0.5).setDepth(21));
    } else parts.push(this.add.text(o.x, o.y, o.label, { ...UI, ...DISPLAY_FONT, fontSize: '17px' }).setOrigin(0.5).setDepth(21));
    // Keyboard shortcut, small in the corner (not on touch screens).
    if (o.key && !isTouchDevice()) parts.push(this.add.text(left + o.w - 9, o.y - o.h / 2 + 6, o.key, { ...UI, fontSize: '11px', color: o.accent ? '#7a4a20' : '#9a92a8' }).setOrigin(1, 0).setDepth(21));
    const index = this.items.length;
    const zone = this.add.zone(o.x, o.y, o.w, o.h).setInteractive({ useHandCursor: true });
    zone.on('pointerover', () => this.select(index));
    zone.on('pointerdown', () => this.activate(index));
    // Cascade in.
    for (const p of parts) {
      const obj = p as Phaser.GameObjects.Graphics;
      obj.setAlpha(0);
      this.tweens.add({ targets: obj, alpha: 1, delay: 300 + index * 70, duration: 260 });
    }
    this.items.push({ label: o.label, run: o.run, row: o.row, col: o.col, x: o.x, y: o.y, w: o.w, h: o.h, bg, parts, accent: o.accent });
  }

  /** One line of controls for the device in use: keyboard, gamepad, or nothing on a touch screen. */
  private drawHint(): void {
    const pad = this.input.gamepad?.total ? this.input.gamepad.getPad(0) : undefined;
    let line = '';
    if (pad) {
      const b = padBindings.get();
      const turn = [describeAction(b, 'rotateLeft'), describeAction(b, 'rotateRight')].filter(Boolean).join('/');
      line = t('menu.pad', { jump: describeAction(b, 'jump'), dash: describeAction(b, 'dash'), scratch: describeAction(b, 'scratch'), meow: describeAction(b, 'meow'), turn, pause: describeAction(b, 'pause') });
    } else if (!touchInput.active && !isTouchDevice()) {
      const k = keyBindings.get();
      // Turning the view, left/right: "Q/E".
      const turn = [describeKeys(k, 'rotateLeft'), describeKeys(k, 'rotateRight')].filter(Boolean).join('/');
      line = t('menu.keysHint', { move: describeMove(k), jump: describeKeys(k, 'jump'), dash: describeKeys(k, 'dash'), scratch: describeKeys(k, 'scratch'), meow: describeKeys(k, 'meow'), turn, pause: describeKeys(k, 'pause') });
    }
    if (!line) return;
    const label = this.add.text(colX(), 494, line, { ...UI, fontSize: '12px', color: '#e8e0f0', backgroundColor: '#1d1a24aa', padding: { x: 8, y: 4 } }).setOrigin(0.5).setDepth(20);
    // Longer than the column on a narrow screen: smaller, never cut.
    label.setScale(Math.min(1, (2 * (colX() - 8)) / label.width));
  }

  /** Version, and "What's new" once after an update. */
  private drawFooter(): void {
    const { height } = VIEW;
    const width = VIEW.width - VIEW.right;
    this.add.text(width - 10, height - 8, `v${APP_VERSION}`, { ...UI, fontSize: '11px', color: '#cfc4dc' }).setOrigin(1, 1).setDepth(20).setAlpha(0.75);
    const seen = storage.get(SEEN_VERSION_KEY);
    const rel = CHANGELOG[0];
    if (!rel || seen === APP_VERSION) return;
    if (seen === null && Object.keys(progressStore.get().levels).length === 0) {
      storage.set(SEEN_VERSION_KEY, APP_VERSION); // a brand-new player: nothing is "new"
      return;
    }
    const badge = this.add
      .text(width - 10, height - 26, t('menu.whatsNew'), { ...UI, fontSize: '14px', fontStyle: 'bold', color: '#1d1a24', backgroundColor: '#ffd27f', padding: { x: 8, y: 3 } })
      .setOrigin(1, 1)
      .setDepth(25)
      .setInteractive({ useHandCursor: true });
    this.tweens.add({ targets: badge, scale: 1.06, duration: 600, yoyo: true, repeat: -1 });
    badge.on('pointerdown', () => {
      storage.set(SEEN_VERSION_KEY, APP_VERSION);
      badge.destroy();
      this.showNews(getLang() === 'en' ? rel.en : rel.it);
    });
  }

  private showNews(lines: string[]): void {
    const { width, height } = VIEW;
    const g = this.add.graphics().setDepth(60);
    g.fillStyle(0x000000, 0.55).fillRect(0, 0, width, height);
    g.fillStyle(0x26222f, 0.97).fillRoundedRect(width / 2 - 260, height / 2 - 120, 520, 240, 16);
    g.lineStyle(2, 0xffd27f, 1).strokeRoundedRect(width / 2 - 260, height / 2 - 120, 520, 240, 16);
    const text = this.add
      .text(width / 2, height / 2, [t('menu.whatsNewTitle', { v: APP_VERSION }), '', ...lines.map((l) => `•  ${l}`)].join('\n'), { ...UI, fontSize: '15px', lineSpacing: 6, wordWrap: { width: 470 } })
      .setOrigin(0.5)
      .setDepth(61);
    const close = () => {
      g.destroy();
      text.destroy();
    };
    this.time.delayedCall(100, () => this.input.once('pointerdown', close));
    this.input.keyboard?.once('keydown', close);
  }

  private showTapToStart(): void {
    const { width, height } = VIEW;
    this.waiting = true;
    const shade = this.add.rectangle(0, 0, width, height, 0x1d1a24, 0.45).setOrigin(0).setDepth(70).setInteractive();
    const label = this.add
      .text(width / 2, height / 2, [t('menu.tap'), installHint()].filter(Boolean).join('\n'), { ...UI, ...DISPLAY_FONT, fontSize: '24px', align: 'center', backgroundColor: '#1d1a24ee', padding: { x: 18, y: 12 } })
      .setOrigin(0.5)
      .setDepth(71);
    this.tweens.add({ targets: label, alpha: 0.4, duration: 700, yoyo: true, repeat: -1 });
    this.tapCleanup = () => {
      shade.destroy();
      label.destroy();
    };
    shade.once('pointerdown', () => this.dismissTap());
    this.input.keyboard?.once('keydown', () => this.dismissTap());
  }

  private dismissTap(): void {
    if (!this.waiting) return;
    this.tapCleanup?.();
    this.tapCleanup = undefined;
    // The key that dismissed the overlay must not also press a button.
    this.time.delayedCall(0, () => (this.waiting = false));
    this.registry.set('tapped', true);
    audio.unlock();
    audio.play('select');
  }

  // ---------------------------------------------------------------- focus
  private refresh(): void {
    this.items.forEach((it, i) => {
      const f = i === this.cursor;
      const left = it.x - it.w / 2;
      const top = it.y - it.h / 2;
      const g = it.bg.clear();
      if (it.accent) {
        g.fillStyle(f ? 0xffd27f : 0xf2b45a, 1).fillRoundedRect(left, top, it.w, it.h, 18);
        g.fillStyle(0xffffff, 0.18).fillRoundedRect(left + 4, top + 4, it.w - 8, it.h / 2 - 4, 14);
        if (f) g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(left - 3, top - 3, it.w + 6, it.h + 6, 20);
      } else {
        g.fillStyle(f ? 0x4a4458 : 0x26222f, f ? 0.95 : 0.82).fillRoundedRect(left, top, it.w, it.h, 14);
        g.lineStyle(2, f ? 0xffd27f : 0x4a4458, 1).strokeRoundedRect(left, top, it.w, it.h, 14);
      }
    });
  }

  private select(i: number): void {
    if (this.leaving || this.waiting || this.more || i === this.cursor) return;
    this.cursor = i;
    audio.play('select');
    this.refresh();
  }

  /** Up/down between rows (keeping the column when there is one). */
  private moveRow(d: number): void {
    const cur = this.items[this.cursor]!;
    const rows = [...new Set(this.items.map((i) => i.row))].sort((a, b) => a - b);
    const r = rows[(rows.indexOf(cur.row) + d + rows.length) % rows.length]!;
    const inRow = this.items.filter((i) => i.row === r);
    const target = inRow.find((i) => i.col === cur.col) ?? inRow[0]!;
    this.select(this.items.indexOf(target));
  }

  private moveCol(d: number): void {
    if (this.leaving || this.waiting) return;
    const cur = this.items[this.cursor]!;
    const target = this.items.find((i) => i.row === cur.row && i.col === cur.col + d);
    if (target) this.select(this.items.indexOf(target));
  }

  private activate(i: number): void {
    if (this.leaving || this.waiting || this.more) return;
    this.cursor = i;
    this.refresh();
    this.items[i]!.run();
  }

  // ---------------------------------------------------------------- "More…"
  private openMore(): void {
    if (this.leaving || this.more) return;
    audio.unlock();
    audio.play('select');
    const { width, height } = VIEW;
    const items: MoreItem[] = [
      { label: t('menu.newGame'), run: () => this.newGame() },
      { label: t('menu.friends', { n: friendStore.count(), total: friendStore.total }), run: () => this.go('Friends') },
      { label: t('menu.controls'), run: () => this.go('Options') },
      { label: t('menu.settings'), run: () => this.go('Settings') },
      { label: t('menu.style'), run: () => this.go('Style') },
      { label: t('menu.stats'), run: () => this.go('Stats') },
      { label: t('menu.levelList'), run: () => this.go('LevelSelect') },
      { label: t('menu.gallery', { n: galleryStore.list().length }), run: () => this.go('Gallery') },
      { label: t('menu.editor'), run: () => openEditor() },
      { label: t('menu.language'), run: () => this.toggleLanguage() },
      { label: t('menu.close'), run: () => this.closeMore() },
    ];
    const h = items.length * 36 + 40;
    const panel = this.add.container(0, 0).setDepth(50);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.5).fillRect(0, 0, width, height);
    g.fillStyle(0x26222f, 0.97).fillRoundedRect(width / 2 - 220, height / 2 - h / 2, 440, h, 16);
    g.lineStyle(2, 0xffd27f, 1).strokeRoundedRect(width / 2 - 220, height / 2 - h / 2, 440, h, 16);
    panel.add(g);
    const texts = items.map((_, i) => {
      const txt = this.add
        .text(width / 2, height / 2 - h / 2 + 38 + i * 36, '', { ...UI, fontSize: '19px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.selectMore(i))
        .on('pointerdown', () => {
          this.selectMore(i);
          this.activateMore();
        });
      panel.add(txt);
      return txt;
    });
    this.more = { panel, items, texts, cursor: 0, confirmNew: false };
    this.refreshMore();
  }

  private closeMore(): void {
    if (!this.more) return;
    audio.play('select');
    this.more.panel.destroy();
    this.more = null;
  }

  private selectMore(i: number): void {
    if (!this.more || i === this.more.cursor) return;
    this.more.cursor = i;
    this.more.confirmNew = false;
    audio.play('select');
    this.refreshMore();
  }

  private moveMore(d: number): void {
    if (!this.more) return;
    this.selectMore((this.more.cursor + d + this.more.items.length) % this.more.items.length);
  }

  private activateMore(): void {
    this.more?.items[this.more.cursor]!.run();
  }

  private refreshMore(): void {
    const m = this.more;
    if (!m) return;
    m.texts.forEach((txt, i) => {
      const sel = i === m.cursor;
      const confirm = i === 0 && m.confirmNew;
      const label = confirm ? t('menu.newGameConfirm') : m.items[i]!.label;
      txt.setText(sel ? `▶ ${label} ◀` : label).setColor(confirm ? '#ff9f8a' : sel ? '#ffd27f' : '#fff4dc');
    });
  }

  /** "New game" restarts from level 1: with progress saved it asks once more. */
  private newGame(): void {
    if (!this.more) return;
    if (Object.keys(progressStore.get().levels).length && !this.more.confirmNew) {
      this.more.confirmNew = true;
      audio.play('tink');
      this.refreshMore();
      return;
    }
    this.startLevel(LEVELS[0]!);
  }

  // ---------------------------------------------------------------- actions
  private startLevel(key: string): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.registry.set('run', newRun(key));
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { levelKey: key }));
  }

  private go(scene: Target): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.scene.start(scene);
  }

  /** Petting the cat on the island: it purrs. */
  private pet(): void {
    if (this.waiting) return;
    audio.unlock();
    audio.play('purr');
    this.diorama?.purr();
  }

  private toggleMute(): void {
    audio.unlock();
    audio.toggleMute();
    this.scene.restart();
  }

  /** Switches Italian ↔ English and redraws the menu. */
  private toggleLanguage(): void {
    if (this.leaving) return;
    audio.unlock();
    audio.play('select');
    language.set(language.get() === 'it' ? 'en' : 'it');
    applyDocumentLanguage();
    this.scene.restart();
  }
}
