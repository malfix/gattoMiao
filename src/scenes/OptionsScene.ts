import Phaser from 'phaser';
import { setupView, VIEW } from '../render/hidpi';
import { PAD_ACTIONS, buttonName, describeAction, isBindable, padActionLabel, rebind, type PadAction } from '../core/bindings';
import { t } from '../core/i18n';
import { clearKey, KEY_ACTIONS, keyActionLabel, keyName, rebindKey, type KeyAction } from '../core/keyBindings';
import { audio } from '../systems/AudioSystem';
import { keyBindings, padBindings } from '../systems/settings';
import { addBackButton, MenuNav } from './menuNav';

const TEXT = { fontFamily: 'monospace', color: '#fff4dc' };
const LISTEN_TIMEOUT_MS = 6000;
/** Row pitch, px: 17 actions plus headers and buttons must fit above the status line. */
const ROW_H = 18;
const DPAD_LEFT = 14;
const DPAD_RIGHT = 15;

type Row =
  | { kind: 'key'; action: KeyAction }
  | { kind: 'resetKeys' }
  | { kind: 'pad'; action: PadAction }
  | { kind: 'resetPad' }
  | { kind: 'back' };

const ROWS: Row[] = [
  ...KEY_ACTIONS.map((action): Row => ({ kind: 'key', action })),
  { kind: 'resetKeys' },
  ...PAD_ACTIONS.map((action): Row => ({ kind: 'pad', action })),
  { kind: 'resetPad' },
  { kind: 'back' },
];
const FIRST_PAD_ROW = ROWS.findIndex((r) => r.kind === 'pad');

type Listening = { kind: 'key'; action: KeyAction; slot: 0 | 1 } | { kind: 'pad'; action: PadAction } | null;

/**
 * Controls screen (menu → O / Y): keyboard keys (two slots per action) and gamepad buttons.
 * Navigation uses fixed keys/buttons (arrows/WASD, Enter, Esc; d-pad, A, B), so a bad remap
 * can always be undone.
 */
export class OptionsScene extends Phaser.Scene {
  private rowTexts: Phaser.GameObjects.Text[] = [];
  private status!: Phaser.GameObjects.Text;
  private padInfo!: Phaser.GameObjects.Text;
  private cursor = 0;
  /** Selected slot (0/1) on keyboard rows. */
  private slot: 0 | 1 = 0;
  private listening: Listening = null;
  private listenTimer?: Phaser.Time.TimerEvent;
  private nav!: MenuNav;
  private navCooldownUntil = 0;
  private armed = false;

  constructor() {
    super('Options');
  }

  create(): void {
    setupView(this);
    this.cameras.main.fadeIn(180, 29, 26, 36);
    const { width, height } = VIEW;
    this.cursor = 0;
    this.slot = 0;
    this.listening = null;
    audio.playMusic('menu');

    this.add
      .text(width / 2, height * 0.065, t('controls.title'), { ...TEXT, fontSize: '36px', color: '#ffd27f', stroke: '#1d1a24', strokeThickness: 7 })
      .setOrigin(0.5);

    const x = width / 2 - 250;
    let y = height * 0.12;
    const header = (label: string, extra = '') => {
      this.add.text(x, y, label, { ...TEXT, fontSize: '16px', color: '#a89cb8' });
      if (extra) this.add.text(x + 250, y, extra, { ...TEXT, fontSize: '16px', color: '#a89cb8' });
      y += ROW_H;
    };
    this.rowTexts = [];
    ROWS.forEach((row, i) => {
      if (i === 0) header(t('controls.keyboard'), t('controls.slots'));
      if (i === FIRST_PAD_ROW) {
        y += 6;
        header(t('controls.gamepad'));
        this.padInfo = this.add.text(x + 120, y - ROW_H, '', { ...TEXT, fontSize: '14px', color: '#bfe6ff' });
      }
      if (row.kind === 'back') y += 6;
      this.rowTexts.push(this.add.text(x, y, '', { ...TEXT, fontSize: '16px' }));
      y += ROW_H;
    });

    this.status = this.add.text(width / 2, height * 0.93, '', { ...TEXT, fontSize: '16px', color: '#9ff59f', align: 'center' }).setOrigin(0.5);
    this.add
      .text(width / 2, height * 0.968, t('controls.help'), {
        ...TEXT,
        fontSize: '13px',
        color: '#a89cb8',
      })
      .setOrigin(0.5);

    addBackButton(this, () => this.back());
    this.nav = new MenuNav(this, {
      move: (d) => this.move(d),
      confirm: () => this.confirm(),
      back: () => this.back(),
      // Also briefly after a rebind: Phaser sees the same key press a frame later.
      blocked: () => this.listening !== null || this.time.now < this.navCooldownUntil,
      padButton: (index) => {
        if (this.listening?.kind === 'pad') {
          this.assignPad(this.listening.action, index);
          return true;
        }
        if (this.listening) return true; // waiting for a key: ignore the pad
        if (index === DPAD_LEFT || index === DPAD_RIGHT) {
          this.setSlot(index === DPAD_LEFT ? 0 : 1);
          return true;
        }
        return false;
      },
    });

    // Raw key presses (by physical code) for rebinding, slot selection and clearing.
    const onKey = (e: KeyboardEvent) => this.onKey(e);
    window.addEventListener('keydown', onKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', onKey));

    this.refresh();
  }

  update(): void {
    const pad = this.nav.pad();
    this.padInfo.setText(pad ? pad.id.slice(0, 48) : t('controls.noPad'));
    this.nav.update();
  }

  private onKey(e: KeyboardEvent): void {
    if (e.repeat) return;
    const l = this.listening;
    if (l?.kind === 'key') {
      e.preventDefault();
      if (!this.armed) return; // the Enter / Space that started listening
      if (e.code === 'Escape') return; // MenuNav's back() cancels
      const r = rebindKey(keyBindings.get(), l.action, l.slot, e.code);
      if (!r.ok) {
        this.stopListening(r.reason, '#ff9f9f');
        audio.play('hurt');
        return;
      }
      keyBindings.set(r.bindings);
      audio.play('pickup');
      this.stopListening(t('controls.bound', { action: keyActionLabel(l.action), key: keyName(e.code) }));
      return;
    }
    if (l) return;
    const row = ROWS[this.cursor]!;
    if (row.kind !== 'key') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.setSlot(0);
    else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.setSlot(1);
    else if (e.code === 'Delete' || e.code === 'Backspace') {
      const r = clearKey(keyBindings.get(), row.action, this.slot);
      if (r.ok) {
        keyBindings.set(r.bindings);
        audio.play('select');
        this.status.setColor('#9ff59f').setText(t('controls.cleared', { action: keyActionLabel(row.action), n: this.slot + 1 }));
      } else this.status.setColor('#ff9f9f').setText(r.reason);
      this.refresh();
    }
  }

  private setSlot(s: 0 | 1): void {
    if (ROWS[this.cursor]!.kind !== 'key' || this.slot === s) return;
    this.slot = s;
    audio.play('select');
    this.refresh();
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
    switch (row.kind) {
      case 'back':
        return this.back();
      case 'resetKeys':
        keyBindings.reset();
        audio.play('select');
        this.status.setColor('#9ff59f').setText(t('controls.keysReset'));
        return this.refresh();
      case 'resetPad':
        padBindings.reset();
        audio.play('select');
        this.status.setColor('#9ff59f').setText(t('controls.padReset'));
        return this.refresh();
      case 'key':
        this.listen({ kind: 'key', action: row.action, slot: this.slot }, t('controls.listenKey', { action: keyActionLabel(row.action), n: this.slot + 1 }));
        return;
      case 'pad':
        if (!this.nav.pad()) {
          this.status.setColor('#ff9f9f').setText(t('controls.needPad'));
          return;
        }
        this.listen({ kind: 'pad', action: row.action }, t('controls.listenPad', { action: padActionLabel(row.action) }));
    }
  }

  private listen(l: NonNullable<Listening>, message: string): void {
    this.listening = l;
    // Phaser can handle the confirming key synchronously, before our window listener sees that
    // same press: accept keys only from the next frame on.
    this.armed = false;
    this.time.delayedCall(0, () => (this.armed = true));
    this.status.setColor('#9ff59f').setText(message);
    this.listenTimer = this.time.delayedCall(LISTEN_TIMEOUT_MS, () => this.stopListening(t('controls.noKey')));
    this.refresh();
  }

  private assignPad(action: PadAction, button: number): void {
    if (!isBindable(button)) {
      this.status.setColor('#ff9f9f').setText(t('controls.reserved', { button: buttonName(button) }));
      return;
    }
    padBindings.set(rebind(padBindings.get(), action, button));
    audio.play('pickup');
    this.stopListening(t('controls.bound', { action: padActionLabel(action), key: buttonName(button) }));
  }

  private stopListening(message: string, color = '#9ff59f'): void {
    this.listenTimer?.remove();
    this.listenTimer = undefined;
    this.listening = null;
    this.navCooldownUntil = this.time.now + 150;
    this.status.setColor(color).setText(message);
    this.refresh();
  }

  private back(): void {
    if (this.listening) return this.stopListening(t('controls.cancelled'));
    audio.play('select');
    this.scene.start('Menu');
  }

  private refresh(): void {
    const keys = keyBindings.get();
    const pad = padBindings.get();
    const l = this.listening;
    ROWS.forEach((row, i) => {
      const selected = i === this.cursor;
      let label: string;
      if (row.kind === 'key') {
        const cell = (s: 0 | 1) => {
          const name = l?.kind === 'key' && l.action === row.action && l.slot === s ? '…' : keyName(keys[row.action][s]);
          return (selected && this.slot === s ? `[${name}]` : ` ${name} `).padEnd(12);
        };
        label = `${keyActionLabel(row.action).padEnd(11)}${cell(0)}${cell(1)}`;
      } else if (row.kind === 'pad') {
        label = `${padActionLabel(row.action).padEnd(11)} ${l?.kind === 'pad' && l.action === row.action ? '…' : describeAction(pad, row.action)}`;
      } else if (row.kind === 'resetKeys') label = t('controls.resetKeys');
      else if (row.kind === 'resetPad') label = t('controls.resetPad');
      else label = t('controls.back');
      this.rowTexts[i]!.setText(`${selected ? '▶ ' : '  '}${label}`).setColor(selected ? '#ffd27f' : '#fff4dc');
    });
  }
}
