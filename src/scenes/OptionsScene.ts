import Phaser from 'phaser';
import { ACTION_LABELS, PAD_ACTIONS, buttonName, describeAction, isBindable, rebind, type PadAction } from '../core/bindings';
import { audio } from '../systems/AudioSystem';
import { padBindings } from '../systems/settings';
import { MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
const LISTEN_TIMEOUT_MS = 6000;

type Row = { kind: 'action'; action: PadAction } | { kind: 'reset' } | { kind: 'back' };

const ROWS: Row[] = [
  ...PAD_ACTIONS.map((action): Row => ({ kind: 'action', action })),
  { kind: 'reset' },
  { kind: 'back' },
];

/** Gamepad remapping screen. Opened from the main menu (O / Y). */
export class OptionsScene extends Phaser.Scene {
  private rowTexts: Phaser.GameObjects.Text[] = [];
  private status!: Phaser.GameObjects.Text;
  private padInfo!: Phaser.GameObjects.Text;
  private cursor = 0;
  /** Action waiting for a button press, if any. */
  private listening: PadAction | null = null;
  private listenTimer?: Phaser.Time.TimerEvent;
  private nav!: MenuNav;

  constructor() {
    super('Options');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cursor = 0;
    this.listening = null;
    audio.playMusic('menu');

    this.add
      .text(width / 2, height * 0.12, 'Opzioni gamepad', { ...TEXT, fontSize: '44px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 8 })
      .setOrigin(0.5);
    this.padInfo = this.add.text(width / 2, height * 0.22, '', { ...TEXT, fontSize: '16px', color: '#bfe6ff' }).setOrigin(0.5);

    this.rowTexts = ROWS.map((_, i) =>
      this.add.text(width / 2 - 220, height * 0.32 + i * 44, '', { ...TEXT, fontSize: '24px' }),
    );
    this.status = this.add.text(width / 2, height * 0.83, '', { ...TEXT, fontSize: '18px', color: '#9ff59f', align: 'center' }).setOrigin(0.5);
    this.add
      .text(
        width / 2,
        height * 0.92,
        'Su/giù: scegli   Invio / A: cambia   Esc / B: indietro\nIl d-pad resta riservato al movimento',
        { ...TEXT, fontSize: '14px', color: '#a89cb8', align: 'center' },
      )
      .setOrigin(0.5);

    // Menu navigation uses fixed buttons, so a bad remap can always be undone.
    this.nav = new MenuNav(this, {
      move: (d) => this.move(d),
      confirm: () => this.confirm(),
      back: () => this.back(),
      blocked: () => this.listening !== null,
      padButton: (index) => {
        if (!this.listening) return false;
        this.assign(this.listening, index);
        return true;
      },
    });

    this.refresh();
  }

  update(): void {
    const pad = this.nav.pad();
    this.padInfo.setText(pad ? `Gamepad: ${pad.id.slice(0, 60)}` : 'Nessun gamepad: collegalo e premi un tasto');
    this.nav.update();
  }

  private move(delta: number): void {
    if (this.listening) return;
    this.cursor = (this.cursor + delta + ROWS.length) % ROWS.length;
    audio.play('select');
    this.status.setText('');
    this.refresh();
  }

  private confirm(): void {
    if (this.listening) return;
    const row = ROWS[this.cursor]!;
    audio.unlock();
    if (row.kind === 'back') return this.back();
    if (row.kind === 'reset') {
      padBindings.reset();
      audio.play('select');
      this.status.setText('Tasti predefiniti ripristinati');
      return this.refresh();
    }
    if (!this.nav.pad()) {
      this.status.setColor('#ff9f9f').setText('Collega un gamepad per cambiare i tasti');
      return;
    }
    this.listening = row.action;
    this.status.setColor('#9ff59f').setText(`Premi un tasto per «${ACTION_LABELS[row.action]}»  (Esc annulla)`);
    this.listenTimer = this.time.delayedCall(LISTEN_TIMEOUT_MS, () => this.stopListening('Nessun tasto premuto'));
    this.refresh();
  }

  private assign(action: PadAction, button: number): void {
    if (!isBindable(button)) {
      this.status.setColor('#ff9f9f').setText(`${buttonName(button)} è riservato al movimento: scegli un altro tasto`);
      return;
    }
    padBindings.set(rebind(padBindings.get(), action, button));
    audio.play('pickup');
    this.stopListening(`${ACTION_LABELS[action]} → ${buttonName(button)}`);
  }

  private stopListening(message: string): void {
    this.listenTimer?.remove();
    this.listenTimer = undefined;
    this.listening = null;
    this.status.setColor('#9ff59f').setText(message);
    this.refresh();
  }

  private back(): void {
    if (this.listening) return this.stopListening('Annullato');
    audio.play('select');
    this.scene.start('Menu');
  }

  private refresh(): void {
    const b = padBindings.get();
    ROWS.forEach((row, i) => {
      const selected = i === this.cursor;
      const label =
        row.kind === 'action'
          ? `${ACTION_LABELS[row.action].padEnd(10)} ${this.listening === row.action ? '…' : describeAction(b, row.action)}`
          : row.kind === 'reset'
            ? 'Ripristina predefiniti'
            : 'Indietro';
      this.rowTexts[i]!.setText(`${selected ? '▶ ' : '  '}${label}`).setColor(selected ? '#ffd27f' : '#fff4dc');
    });
  }
}
