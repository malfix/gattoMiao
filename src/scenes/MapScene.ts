import Phaser from 'phaser';
import { GAME_WIDTH, LEVELS, WORLD_SIZE } from '../config';
import { levelName, t } from '../core/i18n';
import { worldToScreen } from '../core/iso';
import { formatTime, isUnlocked, levelStars, starString } from '../core/progress';
import { newRun } from '../core/rules';
import { VARIANTS, variantKey, variantUnlocked, type VariantId } from '../core/variants';
import { fishTotal, parseLevel, type Level } from '../level/loader';
import type { Material } from '../level/schema';
import { CAT_DISPLAY_SCALE, catHeadKey, ensureCatHead } from '../render/catArt';
import { BLOCK_ORIGIN_Y, ensureBlockTexture, flushAtlas, waterRectKey } from '../render/outdoorTextures';
import { DPR, setupView, VIEW } from '../render/hidpi';
import { audio } from '../systems/AudioSystem';
import { progressStore } from '../systems/progressStore';
import { catName, catSkin } from '../systems/settings';
import { ghostStore } from '../systems/ghostStore';
import { encodeGhost } from '../core/ghostShare';
import { addBackButton } from './menuNav';
import { preloadLevels, progressSummary } from './progressSummary';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

/** Island centres on the map (design px), one per level, along a winding route. */
const NODES: [number, number][] = [
  [110, 200],
  [245, 150],
  [385, 195],
  [525, 145],
  [670, 185],
  [830, 245],
  [690, 315],
  [535, 290],
  [355, 320],
];
/** What each island is made of (its look on the map). */
const ISLAND: Material[] = [
  // World 1
  'prato', 'roccia', 'ciottoli', 'muschio', 'assi', 'lastre', 'sabbia', 'ghiaccio', 'roccia',
  // World 2
  'foglie', 'foglie', 'sentiero', 'muschio', 'fango', 'assi', 'muschio', 'foglie', 'foglie',
  // World 3
  'tegole', 'tegole', 'lastre', 'tegole', 'tegole', 'lastre', 'tegole', 'tegole', 'lastre',
  // World 4
  'muschio', 'ghiaia', 'lastre', 'muschio', 'assi', 'ghiaia', 'lastre', 'muschio', 'lastre',
  // World 5
  'lastre', 'roccia', 'muschio', 'assi', 'roccia', 'ghiaccio', 'lastre', 'muschio', 'roccia',
];
/** Node of a level on its world's page. */
const nodeOf = (i: number): [number, number] => {
  const [x, y] = NODES[i % WORLD_SIZE]!;
  return [x + (VIEW.width - GAME_WIDTH) / 2, y]; // the page is designed 960 wide: centred on longer screens
};
/** Rows of the variant chooser: the level as is, then the variants. */
const CHOICES: (VariantId | null)[] = [null, ...VARIANTS.map((v) => v.id)];

/**
 * World map: an island per level joined by a dotted route, the cat's head on the selected one.
 * ←/→ picks the level, ↑/↓ the variant, Enter plays, L opens the plain list, Esc goes back.
 */
export class MapScene extends Phaser.Scene {
  cursor = 0;
  choice = 0;
  private levels: (Level | null)[] = [];
  private marker!: Phaser.GameObjects.Image;
  private info!: Phaser.GameObjects.Text;
  private choiceTexts: Phaser.GameObjects.Text[] = [];
  private status!: Phaser.GameObjects.Text;
  private stars = 0;
  private leaving = false;
  private water?: Phaser.GameObjects.TileSprite;
  private waterTime = 0;

  constructor() {
    super('Map');
  }

  preload(): void {
    preloadLevels(this);
  }

  /** First level of the world shown. */
  private first = 0;
  private wantCursor: number | null = null;

  init(data: { cursor?: number }): void {
    this.wantCursor = data.cursor ?? null;
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.leaving = false;
    this.choice = 0;
    audio.playMusic('menu');
    const progress = progressStore.get();
    this.stars = progressSummary(this, progress).stars;
    this.levels = LEVELS.map((k) => {
      try {
        return parseLevel(this.cache.json.get(k));
      } catch {
        return null;
      }
    });

    this.water = this.add.tileSprite(0, 0, width, height, waterRectKey(0)).setOrigin(0).setTileScale(1 / DPR).setAlpha(0.95);
    // Start on the first level not completed yet (or where a page change asked for).
    const firstOpen = LEVELS.findIndex((k) => !(k in progress.levels));
    this.cursor = this.wantCursor ?? (firstOpen >= 0 ? firstOpen : LEVELS.length - 1);
    this.first = Math.floor(this.cursor / WORLD_SIZE) * WORLD_SIZE;
    const page = LEVELS.slice(this.first, this.first + WORLD_SIZE);
    const world = this.first / WORLD_SIZE + 1;
    this.add.text(width / 2, 34, t(`map.world${world}` as 'map.world1'), { ...TEXT, fontSize: '36px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 7 }).setOrigin(0.5);

    // Route.
    const g = this.add.graphics();
    for (let i = this.first + 1; i < this.first + page.length; i++) {
      const [ax, ay] = nodeOf(i - 1);
      const [bx, by] = nodeOf(i);
      const n = Math.ceil(Math.hypot(bx - ax, by - ay) / 12);
      const done = LEVELS[i - 1]! in progress.levels;
      g.fillStyle(done ? 0xffe0a0 : 0xffffff, done ? 0.9 : 0.35);
      for (let k = 1; k < n; k++) g.fillCircle(ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n + 6, 2.2);
    }

    // Islands.
    page.forEach((key, k) => this.drawIsland(this.first + k, isUnlocked(progress, LEVELS, key)));
    flushAtlas(this);

    // Labels under the islands.
    page.forEach((key, k) => {
      const i = this.first + k;
      const [x, y] = nodeOf(i);
      const lv = this.levels[i];
      const rec = progress.levels[key];
      const open = isUnlocked(progress, LEVELS, key);
      const label = open ? `${i + 1} ${lv ? starString(levelStars(rec, fishTotal(lv), lv.par)) : ''}${rec?.bell ? ' 🔔' : ''}` : `${i + 1} 🔒`;
      this.add
        .text(x, y + 30, label, { ...TEXT, fontSize: '14px', color: open ? '#fff4dc' : '#9a92a8', stroke: '#1d1a24', strokeThickness: 4 })
        .setOrigin(0.5, 0)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => (i === this.cursor ? this.play() : this.select(i)));
    });

    ensureCatHead(this, catSkin());
    this.marker = this.add.image(0, 0, catHeadKey(catSkin())).setScale(CAT_DISPLAY_SCALE * 1.6).setDepth(10);

    // Info panel.
    const panelY = height * 0.72;
    const inset = Math.max(VIEW.left, VIEW.right);
    this.add.rectangle(width / 2, panelY + 52, width - 80 - 2 * inset, 128, 0x1d1a24, 0.82).setStrokeStyle(2, 0x4a4458);
    this.info = this.add.text(70 + inset, panelY, '', { ...TEXT, fontSize: '17px', lineSpacing: 6 });
    this.choiceTexts = CHOICES.map((_, k) =>
      this.add
        .text(width - 300 - inset, panelY - 4 + k * 22, '', { ...TEXT, fontSize: '16px' })
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => {
          this.choice = k;
          this.refresh();
        }),
    );
    this.status = this.add.text(width / 2, height - 22, '', { ...TEXT, fontSize: '14px', color: '#a89cb8' }).setOrigin(0.5);

    this.placeMarker(false);
    // Other worlds: arrows at the edges of the page.
    if (this.first > 0) this.add.text(18 + VIEW.left, height * 0.42, '◀', { ...TEXT, fontSize: '28px', color: '#ffd27f' }).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.select(this.first - 1));
    if (this.first + WORLD_SIZE < LEVELS.length)
      this.add.text(width - 40 - VIEW.right, height * 0.42, '▶', { ...TEXT, fontSize: '28px', color: '#ffd27f' }).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.select(this.first + WORLD_SIZE));

    const back = () => {
      if (this.leaving) return;
      audio.play('select');
      this.scene.start('Menu');
    };
    addBackButton(this, back);
    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.select(this.cursor - 1));
    kb.on('keydown-A', () => this.select(this.cursor - 1));
    kb.on('keydown-RIGHT', () => this.select(this.cursor + 1));
    kb.on('keydown-D', () => this.select(this.cursor + 1));
    kb.on('keydown-UP', () => this.pick(-1));
    kb.on('keydown-W', () => this.pick(-1));
    kb.on('keydown-DOWN', () => this.pick(1));
    kb.on('keydown-S', () => this.pick(1));
    kb.on('keydown-ENTER', () => this.play());
    kb.on('keydown-SPACE', () => this.play());
    kb.on('keydown-ESC', back);
    kb.on('keydown-L', () => !this.leaving && this.scene.start('LevelSelect'));
    kb.on('keydown-C', () => void this.copyRace());
    this.input.gamepad?.on('down', (_p: unknown, b: Phaser.Input.Gamepad.Button) => {
      if (b.index === 14) this.select(this.cursor - 1);
      else if (b.index === 15) this.select(this.cursor + 1);
      else if (b.index === 12) this.pick(-1);
      else if (b.index === 13) this.pick(1);
      else if (b.index === 0 || b.index === 9) this.play();
      else if (b.index === 1) back();
    });
    this.refresh();
  }

  update(_t: number, delta: number): void {
    this.waterTime += delta / 1000;
    const f = Math.floor(this.waterTime * 6) % 16;
    this.water?.setTexture(waterRectKey(f));
  }

  /** A 2 × 2 island of terrain blocks; the boss level gets a little tower. */
  private drawIsland(i: number, open: boolean): void {
    const [x, y] = nodeOf(i);
    const kind = ISLAND[i] ?? 'prato';
    const cells: [number, number, number][] = [
      [0, 0, 1],
      [1, 0, 1],
      [0, 1, 1],
      [1, 1, 1],
    ];
    // The boss level of each world gets a tower (lighthouse, oak).
    if (i % WORLD_SIZE === WORLD_SIZE - 1) cells.splice(1, 0, [0, 0, 2], [0, 0, 3]);
    cells.sort((a, b) => a[0] + a[1] - (b[0] + b[1]) || a[2] - b[2]);
    for (const [cx, cy, z] of cells) {
      const p = worldToScreen(cx - 1, cy - 1, z);
      const img = this.add
        .image(x + p.x, y + p.y + 14, ...ensureBlockTexture(this, z > 1 ? 'roccia' : kind, (i + cx + cy) % 3, { L: cy === 1, R: cx === 1 }))
        .setOrigin(0.5, BLOCK_ORIGIN_Y);
      if (!open) img.setTint(0x6a6478);
    }
  }

  private placeMarker(animate: boolean): void {
    const [x, y] = nodeOf(this.cursor);
    this.tweens.killTweensOf(this.marker);
    if (!animate) {
      this.marker.setPosition(x, y - 22);
      return;
    }
    this.tweens.add({ targets: this.marker, x, duration: 260, ease: 'Sine.InOut' });
    this.tweens.add({ targets: this.marker, y: { from: this.marker.y - 18, to: y - 22 }, duration: 260, ease: 'Quad.Out' });
  }

  /** Copies a link to race against your best run of the selected level. */
  private async copyRace(): Promise<void> {
    const key = LEVELS[this.cursor]!;
    const g = ghostStore.get(key);
    if (!g) {
      this.status.setText(t('race.noGhost'));
      return;
    }
    const link = `${window.location.origin}${window.location.pathname}#ghost=${await encodeGhost(key, catName.get(), g)}`;
    void navigator.clipboard?.writeText(link).catch(() => undefined);
    this.status.setText(t('race.copied'));
  }

  private select(i: number): void {
    if (this.leaving) return;
    const n = Math.max(0, Math.min(LEVELS.length - 1, i));
    if (n === this.cursor) return;
    if (Math.floor(n / WORLD_SIZE) !== Math.floor(this.cursor / WORLD_SIZE)) {
      // Another world: redraw the map on its page.
      audio.play('select');
      this.scene.restart({ cursor: n });
      return;
    }
    this.cursor = n;
    this.choice = 0;
    audio.play('select');
    this.status.setText('');
    this.placeMarker(true);
    this.refresh();
  }

  private pick(d: number): void {
    if (this.leaving) return;
    this.choice = (this.choice + d + CHOICES.length) % CHOICES.length;
    audio.play('select');
    this.refresh();
  }

  private play(): void {
    if (this.leaving) return;
    const key = LEVELS[this.cursor]!;
    const progress = progressStore.get();
    audio.unlock();
    if (!isUnlocked(progress, LEVELS, key)) {
      this.status.setText(t('levels.lockedMsg'));
      return;
    }
    const v = CHOICES[this.choice]!;
    if (v && !variantUnlocked(v, this.stars, key in progress.levels)) {
      this.status.setText(key in progress.levels ? t('map.variantLocked', { n: VARIANTS.find((x) => x.id === v)!.stars }) : t('map.variantFinish'));
      return;
    }
    this.leaving = true;
    audio.play('select');
    const levelKey = variantKey(key, v);
    this.registry.set('run', newRun(levelKey));
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('Game', { levelKey }));
  }

  private refresh(): void {
    const key = LEVELS[this.cursor]!;
    const lv = this.levels[this.cursor];
    const progress = progressStore.get();
    const open = isUnlocked(progress, LEVELS, key);
    const rec = progress.levels[key];
    const name = lv ? levelName(key, lv.name) : t('levels.fallbackName', { n: this.cursor + 1 });
    const lines = open
      ? [
          `${this.cursor + 1}. ${name}`,
          lv ? `${t('map.fish')} ${rec ? rec.bestFish : '–'}/${fishTotal(lv)}    ${t('map.best')} ${rec ? formatTime(rec.bestTime) : '–'}` : '',
          lv ? `${starString(levelStars(rec, fishTotal(lv), lv.par))}   ${lv.par !== null ? t('levels.goalTime', { time: formatTime(lv.par) }) : ''}` : '',
          t('map.help'),
        ]
      : [`${this.cursor + 1}. ${t('levels.locked')}`, t('levels.lockedMsg')];
    this.info.setText(lines.join('\n'));
    CHOICES.forEach((v, k) => {
      const sel = k === this.choice;
      const label = v ? t(`variant.${v}`) : t('map.normal');
      const vrec = v ? progress.levels[variantKey(key, v)] : undefined;
      const unlocked = !v || variantUnlocked(v, this.stars, key in progress.levels);
      const tail = !unlocked ? `  🔒★${VARIANTS.find((x) => x.id === v)!.stars}` : vrec ? `  ✓ ${formatTime(vrec.bestTime)}` : '';
      this.choiceTexts[k]!.setText(`${sel ? '▶ ' : '  '}${label}${tail}`).setColor(!unlocked ? '#8a80a0' : sel ? '#ffd27f' : '#fff4dc').setVisible(open);
    });
  }
}
