import Phaser from 'phaser';
import { setupView, VIEW } from '../render/hidpi';
import { newRun, type RunState } from '../core/rules';
import { audio } from '../systems/AudioSystem';
import { t } from '../core/i18n';
import { friendStore } from '../systems/friendStore';

const TITLE = { fontFamily: 'monospace', fontSize: '56px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 };
const BODY = { fontFamily: 'monospace', fontSize: '22px', color: '#fff4dc' };

/** Shared layout for the end-of-run screens. Enter / Space / gamepad continues, Esc / B goes to the menu. */
abstract class EndScene extends Phaser.Scene {
  protected abstract title: string;
  protected abstract prompt: string;
  protected abstract lines(run: RunState | undefined): string[];
  /** Where Enter leads. */
  protected abstract next(): void;

  create(): void {
    setupView(this);
    audio.stopMusic();
    const { width, height } = VIEW;
    const run = this.registry.get('run') as RunState | undefined;
    this.add.text(width / 2, height / 3, this.title, TITLE).setOrigin(0.5);
    this.add.text(width / 2, height / 2 + 10, this.lines(run).join('\n'), { ...BODY, align: 'center' }).setOrigin(0.5);
    const prompt = this.add.text(width / 2, height * 0.75, this.prompt, BODY).setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });

    let done = false;
    const leave = (to: () => void) => {
      if (done) return;
      done = true;
      audio.play('select');
      to();
    };
    const go = () => leave(() => this.next());
    const menu = () => leave(() => this.scene.start('Menu'));
    // Short delay so a key still held from gameplay does not skip the screen.
    this.time.delayedCall(400, () => {
      this.input.keyboard?.on('keydown-ENTER', go);
      this.input.keyboard?.on('keydown-SPACE', go);
      this.input.keyboard?.on('keydown-ESC', menu);
      // Standard mapping: B (1) goes to the menu, any other button continues.
      this.input.gamepad?.on('down', (_p: Phaser.Input.Gamepad.Gamepad, b: Phaser.Input.Gamepad.Button) =>
        b.index === 1 ? menu() : go(),
      );
      // Touch / mouse: tap to continue, or the "Menu" button.
      this.input.on('pointerdown', (_p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => (over.includes(menuButton) ? menu() : go()));
    });
    const menuButton = this.add
      .text(width / 2, height * 0.88, t('end.menu'), { ...BODY, color: '#cfc4dc' })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
  }
}

export class GameOverScene extends EndScene {
  // Getters, not fields: the language can change while the game runs.
  protected get title() {
    return t('end.gameOver');
  }
  protected get prompt() {
    return t('end.gameOverPrompt');
  }
  constructor() {
    super('GameOver');
  }
  protected next(): void {
    const start = (this.registry.get('run') as RunState | undefined)?.startLevel;
    const run = newRun(start);
    this.registry.set('run', run);
    this.scene.start('Game', { levelKey: run.startLevel });
  }
  protected lines(): string[] {
    return [t('end.gameOverText')];
  }
}

export class WinScene extends EndScene {
  protected get title() {
    return t('end.win');
  }
  protected get prompt() {
    return t('end.winPrompt');
  }
  constructor() {
    super('Win');
  }
  create(): void {
    super.create();
    audio.play('win');
  }
  /** On to the moon party, if anybody is coming. */
  protected next(): void {
    this.scene.start(friendStore.count() ? 'Friends' : 'Menu');
  }
  protected lines(run: RunState | undefined): string[] {
    return [t('end.winText'), t('end.winStats', { fish: run?.totalFish ?? 0, lives: run?.lives ?? 0 }), ...(friendStore.count() ? [t('end.party', { n: friendStore.count(), total: friendStore.total })] : [])];
  }
}
