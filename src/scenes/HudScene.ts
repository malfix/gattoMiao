import Phaser from 'phaser';
import { setupView, VIEW } from '../render/hidpi';
import { t } from '../core/i18n';
import { describeAction } from '../core/bindings';
import { formatTime } from '../core/progress';
import { isExitOpen } from '../core/rules';
import { tex } from '../render/outdoorTextures';
import { TEX } from '../render/placeholders';
import { THEME } from '../render/cartoon/theme';
import { DRAWN } from '../render/style';
import { audio } from '../systems/AudioSystem';
import { DISPLAY_FONT, displaySize } from '../ui/font';
import { VIEW_CHANGED } from '../systems/fullscreen';
import { assistMode, bigText, catName, catSkin, colorblind, keyBindings, padBindings } from '../systems/settings';
import { describeKeys } from '../core/keyBindings';
import { MenuNav } from './menuNav';
import { printStore } from '../systems/printStore';
import { goodCss } from '../render/palette';
import { CUSTOM_LEVEL } from '../editor/model';
import { TouchControls } from '../ui/TouchControls';
import { CAT_DISPLAY_SCALE, catHeadKey, ensureCatTextures } from '../render/catArt';
import { GAME_EVENTS, type GameScene, type ToastKind } from './GameScene';

const BASE_FONT = DRAWN
  ? { ...DISPLAY_FONT, fontSize: '20px', color: '#ffffff', stroke: THEME.textEdge, strokeThickness: 6 }
  : { fontFamily: 'monospace', fontSize: '20px', color: '#fff4dc', stroke: '#1d1a24', strokeThickness: 4 };
/** Boxes behind the counters, in the styles that have them: dark text on paper instead of light text with an edge. */
const PANEL = DRAWN ? THEME.panel : undefined;
const COUNTER = PANEL ? { color: PANEL.text, strokeThickness: 0 } : {};
const TEXT_COLOR = PANEL?.text ?? '#fff4dc';
const goodText = () => (PANEL ? (colorblind.get() ? PANEL.goodSafe : PANEL.good) : goodCss());
/** Font size in px, enlarged by the "big text" setting. */
const px = (n: number) => `${Math.round(n * (bigText.get() ? 1.3 : 1))}px`;

/** Overlay: lives, fish counter, toasts, hints, pause menu. Reads the Game scene's state every frame. */
export class HudScene extends Phaser.Scene {
  private panels?: Phaser.GameObjects.Graphics;
  /** Panel sizes last drawn. */
  private panelKey = '';
  private livesText!: Phaser.GameObjects.Text;
  private fishText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private fishIcon!: Phaser.GameObjects.Image;
  private bellIcon!: Phaser.GameObjects.Image;
  private bossText!: Phaser.GameObjects.Text;
  private pawText!: Phaser.GameObjects.Text;
  /** F3: frames per second and objects in the game scene. */
  private fpsText!: Phaser.GameObjects.Text;
  private toastText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private pauseLayer!: Phaser.GameObjects.Container;
  private pauseItems: { label: string; run(): void }[] = [];
  private pauseTexts: Phaser.GameObjects.Text[] = [];
  private pauseCursor = 0;
  private nav!: MenuNav;
  private touch!: TouchControls;
  private lastFish = -1;
  private prevStart = false;

  constructor() {
    super('Hud');
  }

  get paused(): boolean {
    return this.scene.isPaused('Game');
  }

  create(): void {
    setupView(this);
    this.lastFish = -1;
    this.prevStart = false;
    const FONT = { ...BASE_FONT, fontSize: px(20) };
    // `left` / `right`: edges clear of a notch.
    const { width, height, left } = VIEW;
    const right = width - VIEW.right;
    const skin = catSkin();
    ensureCatTextures(this, skin);
    this.panels = PANEL ? this.add.graphics() : undefined;
    this.panelKey = '';
    this.add.image(24 + left, 24, catHeadKey(skin)).setScale(CAT_DISPLAY_SCALE * 1.1);
    if (catName.get()) this.add.text(10 + left, 44, catName.get(), { ...FONT, fontSize: px(13), color: '#ffd27f', strokeThickness: 3 });
    this.livesText = this.add.text(44 + left, 14, '', { ...FONT, ...COUNTER });
    this.fishIcon = this.add.image(126 + left, 26, ...tex(this, TEX.fish)).setScale(1.1);
    this.fishText = this.add.text(146 + left, 14, '', { ...FONT, ...COUNTER });
    this.bellIcon = this.add.image((bigText.get() ? 290 : 250) + left, 26, ...tex(this, TEX.bell)).setVisible(false);

    this.timeText = this.add.text(right - 16, 14, '', { ...FONT, ...COUNTER }).setOrigin(1, 0);
    this.pawText = this.add.text((bigText.get() ? 320 : 276) + left, 14, '', { ...FONT, color: '#ffcf4a', ...COUNTER }).setVisible(false);
    this.fpsText = this.add.text(right - 16, 40, '', { ...FONT, fontSize: '13px', color: '#9ff59f', strokeThickness: 3 }).setOrigin(1, 0).setVisible(false);
    this.input.keyboard?.on('keydown-F3', () => this.fpsText.setVisible(!this.fpsText.visible));
    this.bossText = this.add.text(width / 2, 14, '', { ...FONT, color: '#ff9f8a', ...COUNTER, ...(PANEL ? { color: PANEL.bad } : {}) }).setOrigin(0.5, 0).setVisible(false);
    this.toastText = this.add.text(width / 2, height - 60, '', { ...FONT, fontSize: px(22) }).setOrigin(0.5).setAlpha(0);
    this.hintText = this.add
      .text(width / 2, height - 100, '', { ...FONT, fontSize: px(displaySize(18)), color: '#bfe6ff', align: 'center', wordWrap: { width: width - 80 } })
      .setOrigin(0.5)
      .setAlpha(0);
    this.titleText = this.add
      .text(width / 2, height * 0.2, '', { ...FONT, fontSize: px(40), color: '#ffd27f', strokeThickness: 6 })
      .setOrigin(0.5)
      .setAlpha(0);

    // Pause menu: resume / restart the level / quit to the main menu.
    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.6).setOrigin(0);
    const title = this.add.text(width / 2, height * 0.3, t('pause.title'), { ...FONT, fontSize: '40px', color: '#ffd27f' }).setOrigin(0.5);
    this.pauseItems = [
      { label: t('pause.resume'), run: () => this.togglePause() },
      { label: t('pause.restart'), run: () => this.restartLevel() },
      { label: this.quitLabel(), run: () => this.quitToMenu() },
    ];
    this.pauseTexts = this.pauseItems.map((_, i) =>
      this.add
        .text(width / 2, height * 0.45 + i * 40, '', { ...FONT, fontSize: '26px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.paused && this.selectPause(i))
        .on('pointerdown', () => this.paused && this.pauseItems[i]!.run()),
    );
    const pauseKeys = [describeKeys(keyBindings.get(), 'pause'), describeAction(padBindings.get(), 'pause')].join(' / ');
    const help = this.add
      .text(width / 2, height * 0.72, t('pause.help', { keys: pauseKeys }), {
        ...FONT,
        fontSize: '15px',
        color: '#cfc4dc',
        align: 'center',
      })
      .setOrigin(0.5);
    this.pauseLayer = this.add.container(0, 0, [shade, title, ...this.pauseTexts, help]).setVisible(false);
    this.pauseCursor = 0;
    this.touch = new TouchControls(this, () => this.togglePause(), () => this.paused);
    this.nav = new MenuNav(this, {
      move: (d) => this.selectPause((this.pauseCursor + d + this.pauseItems.length) % this.pauseItems.length),
      confirm: () => this.pauseItems[this.pauseCursor]!.run(),
      blocked: () => !this.paused,
      // The pause button itself is handled in update() (it toggles): do not also "confirm" with it.
      padButton: (index) => padBindings.get().pause.includes(index),
    });

    const game = this.scene.get('Game');
    const onToast = (text: string, kind: ToastKind) => this.showToast(text, kind);
    game.events.on(GAME_EVENTS.toast, onToast);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => game.events.off(GAME_EVENTS.toast, onToast));

    const kb = this.input.keyboard!;
    kb.on('keydown', () => audio.unlock());
    kb.on('keydown-M', () => this.showToast(audio.toggleMute() ? t('audio.off') : t('audio.on'), 'info'));
    // Pause key(s) from the remappable bindings. A window listener (once per physical press)
    // rather than Phaser key events, which can repeat within one frame and would toggle twice.
    const onKey = (e: KeyboardEvent) => {
      if (!e.repeat && keyBindings.is('pause', e.code)) this.togglePause();
    };
    window.addEventListener('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKey));
  
    // The view got a new width (full screen, browser bars): lay everything out again, still paused if it was.
    const data = this.sys.settings.data as { paused?: boolean };
    const wasPaused = data.paused === true;
    data.paused = false; // settings.data outlives this run of the scene
    if (wasPaused) {
      this.pauseLayer.setVisible(true);
      this.selectPause(0);
    }
    const onView = () => this.scene.restart({ paused: this.paused });
    this.game.events.on(VIEW_CHANGED, onView);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.game.events.off(VIEW_CHANGED, onView));
  }

  private selectPause(i: number): void {
    if (i !== this.pauseCursor) audio.play('select');
    this.pauseCursor = i;
    this.pauseTexts.forEach((t, k) => {
      const sel = k === this.pauseCursor;
      t.setText(sel ? `▶ ${this.pauseItems[k]!.label} ◀` : this.pauseItems[k]!.label).setColor(sel ? '#ffd27f' : '#fff4dc');
    });
  }

  private quitLabel(): string {
    const game = this.scene.get('Game') as GameScene;
    if (!game.isCustom) return t('pause.quit');
    if (game.levelKey.startsWith('daily:')) return t('pause.quit');
    return game.levelKey === CUSTOM_LEVEL ? t('pause.editor') : t('pause.gallery');
  }

  private restartLevel(): void {
    const game = this.scene.get('Game') as GameScene;
    this.scene.resume('Game');
    game.scene.restart({ levelKey: game.levelKey });
  }

  private quitToMenu(): void {
    const game = this.scene.get('Game') as GameScene;
    if (game.isCustom) return game.leaveCustom();
    audio.duckMusic(false);
    this.scene.stop('Game');
    this.scene.start('Menu');
  }

  togglePause(): void {
    const game = this.scene.get('Game') as GameScene;
    if (this.paused) {
      this.scene.resume('Game');
      this.pauseLayer.setVisible(false);
      audio.duckMusic(false);
    } else if (game.mode === 'play') {
      this.scene.pause('Game');
      this.touch.releaseAll();
      for (const t of [this.titleText, this.hintText, this.toastText]) {
        this.tweens.killTweensOf(t);
        t.setAlpha(0);
      }
      this.pauseLayer.setVisible(true);
      this.selectPause(0);
      audio.duckMusic(true);
    }
  }

  update(): void {
    this.nav.update();
    const pad = this.input.gamepad?.total ? this.input.gamepad.getPad(0) : undefined;
    const start = pad ? padBindings.isDown(pad, 'pause') : false;
    if (start && !this.prevStart) this.togglePause();
    this.prevStart = start;

    const game = this.scene.get('Game') as GameScene;
    const s = game.state;
    if (!s || !game.run) return;
    this.livesText.setText(assistMode.get() ? '× ∞' : `× ${game.run.lives}`);
    this.fishText.setText(`${s.fish} / ${s.required}`);
    if (game.timeLimit !== null) {
      const left = Math.max(0, game.timeLimit - game.elapsed);
      this.timeText.setText(`⏱ ${formatTime(left)}`).setColor(left < 10 ? (PANEL?.bad ?? '#ff8a7a') : TEXT_COLOR);
    } else this.timeText.setText(formatTime(game.elapsed));
    this.fishText.setColor(isExitOpen(s) ? goodText() : TEXT_COLOR);
    if (this.fpsText.visible) this.fpsText.setText(`${this.game.loop.actualFps.toFixed(0)} fps · ${game.children.length} obj`);
    this.pawText.setVisible(game.printTotal > 0).setText(`🐾${printStore.count(game.levelKey)}/${game.printTotal}`);
    const sg = game.seagull;
    this.bossText.setVisible(!!sg && !sg.defeated);
    if (sg) this.bossText.setText(`${sg.kind === 'corvo' ? t('game.crow') : sg.kind === 'gufo' ? t('game.owl') : t('game.boss')} ${'♥'.repeat(sg.boss.hp)}${'♡'.repeat(3 - sg.boss.hp)}`);
    const bell = !!game.bell?.collected;
    if (bell && !this.bellIcon.visible) {
      this.bellIcon.setVisible(true).setScale(2);
      this.tweens.add({ targets: this.bellIcon, scale: 1, duration: 300, ease: 'Back.Out' });
    } else if (!bell) this.bellIcon.setVisible(false);
    if (s.fish !== this.lastFish) {
      if (this.lastFish >= 0) this.tweens.add({ targets: this.fishIcon, scale: 1.6, duration: 100, yoyo: true });
      this.lastFish = s.fish;
    }
    this.drawPanels();
  }

  /** Paper boxes with an ink border and a hard shadow, as wide as the counters they hold. */
  private drawPanels(): void {
    if (!this.panels || !PANEL) return;
    const boxes: [number, number][] = [
      [10 + VIEW.left, this.livesText.getBounds().right],
      [108 + VIEW.left, this.fishText.getBounds().right],
      [this.timeText.getBounds().left - 8, this.timeText.getBounds().right],
    ];
    for (const t of [this.pawText, this.bossText]) if (t.visible) boxes.push([t.getBounds().left - 8, t.getBounds().right]);
    const h = this.livesText.height + 8;
    const key = `${h}|${boxes.map(([a, b]) => `${Math.round(a)}-${Math.round(b)}`).join()}`;
    if (key === this.panelKey) return;
    this.panelKey = key;
    const ink = parseInt(THEME.ink.slice(1), 16);
    const g = this.panels.clear();
    for (const [a, b] of boxes) {
      const w = b + 8 - a;
      g.fillStyle(ink, 1).fillRect(a + 3, 13, w, h);
      g.fillStyle(PANEL.fill, 1).fillRect(a, 10, w, h);
      g.lineStyle(2.4, ink, 1).strokeRect(a, 10, w, h);
    }
  }

  private showToast(text: string, kind: ToastKind): void {
    const t = kind === 'title' ? this.titleText : kind === 'hint' ? this.hintText : this.toastText;
    const hold = kind === 'title' ? 1000 : kind === 'hint' ? 2400 : 1100;
    this.tweens.killTweensOf(t);
    t.setText(text).setAlpha(1).setScale(kind === 'title' ? 0.8 : 1);
    this.tweens.add({ targets: t, scale: 1, duration: 200, ease: 'Back.Out' });
    this.tweens.add({ targets: t, alpha: 0, delay: hold, duration: 400 });
  }
}
