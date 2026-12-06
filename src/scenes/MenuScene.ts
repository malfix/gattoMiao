import Phaser from 'phaser';
import { describeAction } from '../core/bindings';
import { newRun } from '../core/rules';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { padBindings } from '../systems/settings';

/** Fixed menu buttons (standard mapping): A / Menu start, Y opens the options. */
const PAD_START = [0, 9];
const PAD_OPTIONS = 3;

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    const { width, height } = this.scale;
    this.add
      .text(width / 2, height * 0.2, 'gattoMiao', { ...TEXT, fontSize: '72px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 10 })
      .setOrigin(0.5);
    const cat = this.add.image(width / 2, height * 0.42, TEX.cat).setScale(3);
    this.tweens.add({ targets: cat, y: cat.y - 18, duration: 450, yoyo: true, repeat: -1, ease: 'Quad.Out' });

    const controls = [
      'WASD / frecce   muoviti',
      'Spazio          salta (2× doppio salto)',
      'K / Shift       scatto',
      'J               graffio',
      'Esc             pausa      M  audio on/off',
      this.padLine(),
      'O / Y           opzioni gamepad',
    ];
    this.add.text(width / 2, height * 0.68, controls.join('\n'), { ...TEXT, fontSize: '16px', lineSpacing: 4 }).setOrigin(0.5);
    const prompt = this.add
      .text(width / 2, height * 0.9, 'Premi Invio per iniziare', { ...TEXT, fontSize: '24px', color: '#9ff59f' })
      .setOrigin(0.5);
    this.tweens.add({ targets: prompt, alpha: 0.3, duration: 600, yoyo: true, repeat: -1 });

    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      audio.unlock();
      audio.play('select');
      this.registry.set('run', newRun());
      this.cameras.main.fadeOut(250);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
        this.scene.start('Game', { levelKey: 'level1' }),
      );
    };
    this.input.keyboard?.on('keydown-ENTER', start);
    this.input.keyboard?.on('keydown-SPACE', start);
    this.input.on('pointerdown', start);
    this.input.gamepad?.on('down', (_pad: Phaser.Input.Gamepad.Gamepad, button: Phaser.Input.Gamepad.Button) => {
      if (PAD_START.includes(button.index)) start();
      else if (button.index === PAD_OPTIONS && !started) this.openOptions();
    });
    this.input.keyboard?.on('keydown-O', () => !started && this.openOptions());
  }

  private openOptions(): void {
    audio.unlock();
    audio.play('select');
    this.scene.start('Options');
  }

  private padLine(): string {
    const b = padBindings.get();
    return (
      `Gamepad: stick, ${describeAction(b, 'jump')} salto, ${describeAction(b, 'dash')} scatto, ` +
      `${describeAction(b, 'scratch')} graffio, ${describeAction(b, 'pause')} pausa`
    );
  }
}
