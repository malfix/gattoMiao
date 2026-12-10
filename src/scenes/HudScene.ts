import Phaser from 'phaser';
import { describeAction } from '../core/bindings';
import { formatTime } from '../core/progress';
import { isExitOpen } from '../core/rules';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { catBreed, padBindings } from '../systems/settings';
import { CAT_DISPLAY_SCALE, catHeadKey, ensureCatTextures } from '../render/catArt';
import { GAME_EVENTS, type GameScene, type ToastKind } from './GameScene';

const FONT = { fontFamily: 'monospace', fontSize: '20px', color: '#fff4dc', stroke: '#1d1a24', strokeThickness: 4 };

/** Overlay: lives, fish counter, toasts, hints, pause menu. Reads the Game scene's state every frame. */
export class HudScene extends Phaser.Scene {
  private livesText!: Phaser.GameObjects.Text;
  private fishText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private fishIcon!: Phaser.GameObjects.Image;
  private toastText!: Phaser.GameObjects.Text;
  private hintText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;
  private pauseLayer!: Phaser.GameObjects.Container;
  private lastFish = -1;
  private prevStart = false;

  constructor() {
    super('Hud');
  }

  get paused(): boolean {
    return this.scene.isPaused('Game');
  }

  create(): void {
    this.lastFish = -1;
    this.prevStart = false;
    const breed = catBreed.get();
    ensureCatTextures(this, breed.id);
    this.add.image(24, 26, catHeadKey(breed.id)).setScale(CAT_DISPLAY_SCALE * 1.1);
    this.livesText = this.add.text(44, 14, '', FONT);
    this.fishIcon = this.add.image(126, 26, TEX.fish).setScale(1.1);
    this.fishText = this.add.text(146, 14, '', FONT);

    const { width, height } = this.scale;
    this.timeText = this.add.text(width - 16, 14, '', FONT).setOrigin(1, 0);
    this.toastText = this.add.text(width / 2, height - 60, '', { ...FONT, fontSize: '22px' }).setOrigin(0.5).setAlpha(0);
    this.hintText = this.add
      .text(width / 2, height - 100, '', { ...FONT, fontSize: '18px', color: '#bfe6ff' })
      .setOrigin(0.5)
      .setAlpha(0);
    this.titleText = this.add
      .text(width / 2, height * 0.2, '', { ...FONT, fontSize: '40px', color: '#ffd27f', strokeThickness: 6 })
      .setOrigin(0.5)
      .setAlpha(0);

    const shade = this.add.rectangle(0, 0, width, height, 0x000000, 0.55).setOrigin(0);
    const label = this.add
      .text(width / 2, height / 2, `Pausa\n\nEsc / ${describeAction(padBindings.get(), 'pause')} per continuare`, { ...FONT, fontSize: '28px', align: 'center' })
      .setOrigin(0.5);
    this.pauseLayer = this.add.container(0, 0, [shade, label]).setVisible(false);

    const game = this.scene.get('Game');
    const onToast = (text: string, kind: ToastKind) => this.showToast(text, kind);
    game.events.on(GAME_EVENTS.toast, onToast);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => game.events.off(GAME_EVENTS.toast, onToast));

    const kb = this.input.keyboard!;
    kb.on('keydown', () => audio.unlock());
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-M', () => this.showToast(audio.toggleMute() ? 'Audio disattivato' : 'Audio attivato', 'info'));
  }

  togglePause(): void {
    const game = this.scene.get('Game') as GameScene;
    if (this.paused) {
      this.scene.resume('Game');
      this.pauseLayer.setVisible(false);
      audio.duckMusic(false);
    } else if (game.mode === 'play') {
      this.scene.pause('Game');
      this.pauseLayer.setVisible(true);
      audio.duckMusic(true);
    }
  }

  update(): void {
    const pad = this.input.gamepad?.total ? this.input.gamepad.getPad(0) : undefined;
    const start = pad ? padBindings.isDown(pad, 'pause') : false;
    if (start && !this.prevStart) this.togglePause();
    this.prevStart = start;

    const game = this.scene.get('Game') as GameScene;
    const s = game.state;
    if (!s || !game.run) return;
    this.livesText.setText(`× ${game.run.lives}`);
    this.fishText.setText(`${s.fish} / ${s.required}`);
    this.timeText.setText(formatTime(game.elapsed));
    this.fishText.setColor(isExitOpen(s) ? '#9ff59f' : '#fff4dc');
    if (s.fish !== this.lastFish) {
      if (this.lastFish >= 0) this.tweens.add({ targets: this.fishIcon, scale: 1.6, duration: 100, yoyo: true });
      this.lastFish = s.fish;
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
