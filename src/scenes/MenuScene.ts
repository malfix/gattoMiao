import Phaser from 'phaser';
import { LEVELS } from '../config';
import { describeAction } from '../core/bindings';
import { newRun } from '../core/rules';
import { TEX } from '../render/placeholders';
import { audio } from '../systems/AudioSystem';
import { progressStore } from '../systems/progressStore';
import { padBindings } from '../systems/settings';
import { MenuNav } from './menuNav';

/** Standard mapping: Y opens the options from anywhere in the menu. */
const PAD_OPTIONS = 3;

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };

interface Item {
  label: string;
  run(): void;
}

export class MenuScene extends Phaser.Scene {
  private items: Item[] = [];
  private itemTexts: Phaser.GameObjects.Text[] = [];
  private cursor = 0;
  private leaving = false;
  private nav!: MenuNav;

  constructor() {
    super('Menu');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cursor = 0;
    this.leaving = false;
    this.add
      .text(width / 2, height * 0.16, 'gattoMiao', { ...TEXT, fontSize: '72px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 10 })
      .setOrigin(0.5);
    const cat = this.add.image(width / 2, height * 0.35, TEX.cat).setScale(3);
    this.tweens.add({ targets: cat, y: cat.y - 18, duration: 450, yoyo: true, repeat: -1, ease: 'Quad.Out' });

    const done = Object.keys(progressStore.get().levels).filter((k) => (LEVELS as readonly string[]).includes(k)).length;
    this.items = [
      { label: 'Nuova partita', run: () => this.startGame() },
      { label: `Seleziona livello  (${done}/${LEVELS.length})`, run: () => this.go('LevelSelect') },
      { label: 'Opzioni gamepad', run: () => this.go('Options') },
    ];
    this.itemTexts = this.items.map((_, i) =>
      this.add
        .text(width / 2, height * 0.5 + i * 36, '', { ...TEXT, fontSize: '26px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.activate(i)),
    );

    const controls = [
      'WASD / frecce   muoviti        Spazio  salta (2× doppio salto)',
      'K / Shift       scatto         J       graffio',
      'Esc             pausa          M       audio on/off',
      this.padLine(),
      'Menu: L livelli, O / Y opzioni',
    ];
    this.add
      .text(width / 2, height * 0.85, controls.join('\n'), { ...TEXT, fontSize: '14px', lineSpacing: 3, color: '#cfc4dc' })
      .setOrigin(0.5);

    this.nav = new MenuNav(this, {
      move: (d) => this.select((this.cursor + d + this.items.length) % this.items.length),
      confirm: () => this.activate(this.cursor),
      blocked: () => this.leaving,
      padButton: (index) => {
        if (index !== PAD_OPTIONS || this.leaving) return false;
        this.go('Options');
        return true;
      },
    });
    this.input.keyboard?.on('keydown-O', () => this.go('Options'));
    this.input.keyboard?.on('keydown-L', () => this.go('LevelSelect'));
    this.refresh();
  }

  update(): void {
    this.nav.update();
  }

  private select(i: number): void {
    if (this.leaving || i === this.cursor) return;
    this.cursor = i;
    audio.play('select');
    this.refresh();
  }

  private activate(i: number): void {
    if (this.leaving) return;
    this.cursor = i;
    this.items[i]!.run();
  }

  private startGame(): void {
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.registry.set('run', newRun());
    this.cameras.main.fadeOut(250);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () =>
      this.scene.start('Game', { levelKey: LEVELS[0] }),
    );
  }

  private go(scene: 'LevelSelect' | 'Options'): void {
    if (this.leaving) return;
    this.leaving = true;
    audio.unlock();
    audio.play('select');
    this.scene.start(scene);
  }

  private refresh(): void {
    this.itemTexts.forEach((t, i) => {
      const selected = i === this.cursor;
      t.setText(selected ? `▶ ${this.items[i]!.label} ◀` : this.items[i]!.label).setColor(selected ? '#ffd27f' : '#fff4dc');
    });
  }

  private padLine(): string {
    const b = padBindings.get();
    return (
      `Gamepad: stick, ${describeAction(b, 'jump')} salto, ${describeAction(b, 'dash')} scatto, ` +
      `${describeAction(b, 'scratch')} graffio, ${describeAction(b, 'pause')} pausa`
    );
  }
}
