import Phaser from 'phaser';
import { VIEW } from '../render/hidpi';
import { THEME } from '../render/cartoon/theme';
import { DRAWN } from '../render/style';
import { DISPLAY_FONT, displaySize } from './font';
import { t } from '../core/i18n';
import { isTouchDevice, touchInput } from '../systems/touchInput';
import { buzz } from '../systems/haptics';
import { bigButtons } from '../systems/settings';

/** Stick travel in px for full speed. */
const STICK_RADIUS = 66;
const DEADZONE = 0.18;
const ALPHA_IDLE = DRAWN ? 0.62 : 0.32;
const ALPHA_DOWN = DRAWN ? 0.95 : 0.7;
const DEPTH = 1000;

type ButtonId = 'jump' | 'dash' | 'scratch' | 'meow' | 'pause' | 'rotateLeft' | 'rotateRight';

const B = THEME.buttons;
const TOON_BUTTONS: Record<ButtonId, number> = { jump: B.jump, dash: B.dash, scratch: B.scratch, meow: B.other, pause: B.other, rotateLeft: B.other, rotateRight: B.other };

interface Button {
  id: ButtonId;
  x: number;
  y: number;
  r: number;
  gfx: Phaser.GameObjects.Container;
  pointer: number | null;
}

/**
 * On-screen controls for touch screens, drawn in the HUD: a floating stick (touch anywhere on
 * the left half, drag), jump / dash / scratch buttons on the right, and pause plus the two
 * view-turn buttons (⟲ ⟳) along the top right. Multi-touch.
 * Hidden until the device looks touch-first or the player touches the screen.
 */
export class TouchControls {
  private buttons: Button[] = [];
  private stickBase: Phaser.GameObjects.Arc;
  private stickKnob: Phaser.GameObjects.Arc;
  private stickHint: Phaser.GameObjects.Arc;
  private stickPointer: number | null = null;
  private stickX = 0;
  private stickY = 0;
  private visible = false;

  constructor(
    private scene: Phaser.Scene,
    private onPause: () => void,
    /** While true (e.g. the pause menu is open) the controls ignore touches. */
    private blocked: () => boolean,
  ) {
    const h = VIEW.height;
    const w = VIEW.width - VIEW.right; // clear of the notch
    scene.input.addPointer(3); // up to 4 simultaneous touches
    this.stickBase = scene.add.circle(0, 0, STICK_RADIUS, 0xffffff, 0.12).setStrokeStyle(3, 0xffffff, 0.35).setDepth(DEPTH).setVisible(false);
    this.stickKnob = scene.add.circle(0, 0, 30, 0xffffff, 0.45).setDepth(DEPTH).setVisible(false);
    // Where to put the thumb, shown while the stick is not held.
    this.stickHint = scene.add.circle(150 + VIEW.left, h - 130, STICK_RADIUS, 0xffffff, 0.05).setStrokeStyle(2, 0xffffff, 0.18).setDepth(DEPTH).setVisible(false);
    const k = bigButtons.get() ? 1.25 : 1;
    // Jump under the right thumb, dash and scratch around it.
    this.addButton('jump', w - 88 * k, h - 88 * k, 60 * k, t('touch.jump'));
    this.addButton('dash', w - 222 * k, h - 64 * k, 46 * k, t('touch.dash'));
    this.addButton('scratch', w - 140 * k, h - 214 * k, 46 * k, t('touch.scratch'));
    // Smaller: the voice is used now and then.
    this.addButton('meow', w - 252 * k, h - 166 * k, 36 * k, t('touch.meow'));
    this.addButton('pause', w - 40, 70, 26, '❚❚');
    // Turn the view a quarter, under the pause button (small: used now and then).
    this.addButton('rotateLeft', w - 100, 132, 24, '⟲');
    this.addButton('rotateRight', w - 40, 132, 24, '⟳');

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.down(p));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => this.move(p));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.up(p));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.up(p));
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.releaseAll());

    this.setVisible(touchInput.active || isTouchDevice());
  }

  private addButton(id: ButtonId, x: number, y: number, r: number, label: string): void {
    const ring = DRAWN ? this.scene.add.circle(0, 0, r, TOON_BUTTONS[id], 1).setStrokeStyle(4, B.ring, 1) : this.scene.add.circle(0, 0, r, 0x1d1a24, 0.35).setStrokeStyle(3, 0xffffff, 0.8);
    const text = this.scene.add
      .text(0, 0, label, { ...(DRAWN ? { ...DISPLAY_FONT, stroke: THEME.textEdge, strokeThickness: 4 } : { fontFamily: 'monospace' }), fontSize: id === 'pause' ? '18px' : id === 'rotateLeft' || id === 'rotateRight' ? '24px' : `${displaySize(Math.round(r * 0.36))}px`, color: '#ffffff' })
      .setOrigin(0.5);
    const gfx = this.scene.add.container(x, y, [ring, text]).setDepth(DEPTH).setAlpha(ALPHA_IDLE);
    this.buttons.push({ id, x, y, r, gfx, pointer: null });
  }

  private setVisible(v: boolean): void {
    this.visible = v;
    for (const b of this.buttons) b.gfx.setVisible(v);
    this.stickHint.setVisible(v && this.stickPointer === null);
    if (!v) {
      this.stickBase.setVisible(false);
      this.stickKnob.setVisible(false);
    }
  }

  private isTouch(p: Phaser.Input.Pointer): boolean {
    return p.wasTouch || (p.event as PointerEvent | undefined)?.pointerType === 'touch';
  }

  private down(p: Phaser.Input.Pointer): void {
    if (!this.isTouch(p)) return;
    if (!touchInput.active) {
      touchInput.active = true;
      this.setVisible(true);
    }
    // Generous hit radius: thumbs are imprecise.
    // Nearest button within its hit radius (the small top-right ones have overlapping radii).
    let b: Button | undefined;
    let best = Infinity;
    for (const btn of this.buttons) {
      const d = Phaser.Math.Distance.Between(p.worldX, p.worldY, btn.x, btn.y);
      if (d < btn.r * 1.5 && d / btn.r < best) {
        best = d / btn.r;
        b = btn;
      }
    }
    if (b?.id === 'pause') {
      this.onPause();
      return;
    }
    if (this.blocked()) return;
    if (b?.id === 'rotateLeft' || b?.id === 'rotateRight') {
      touchInput.turns += b.id === 'rotateLeft' ? -1 : 1;
      b.pointer = p.id;
      b.gfx.setAlpha(ALPHA_DOWN).setScale(0.92);
      buzz(8);
      return;
    }
    if (b) {
      b.pointer = p.id;
      b.gfx.setAlpha(ALPHA_DOWN).setScale(0.92);
      if (b.id === 'jump') touchInput.jumpHeld = true;
      touchInput.latched[b.id] = true;
      buzz(8);
      return;
    }
    if (p.worldX < VIEW.width * 0.55 && this.stickPointer === null) {
      this.stickPointer = p.id;
      this.stickX = p.worldX;
      this.stickY = p.worldY;
      this.stickBase.setPosition(p.worldX, p.worldY).setVisible(true);
      this.stickKnob.setPosition(p.worldX, p.worldY).setVisible(true);
      this.stickHint.setVisible(false);
    }
  }

  private move(p: Phaser.Input.Pointer): void {
    if (p.id !== this.stickPointer) return;
    let dx = p.worldX - this.stickX;
    let dy = p.worldY - this.stickY;
    let len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) {
      // The base trails the thumb: sliding further never leaves the stick stuck at its edge.
      this.stickX = p.worldX - (dx * STICK_RADIUS) / len;
      this.stickY = p.worldY - (dy * STICK_RADIUS) / len;
      this.stickBase.setPosition(this.stickX, this.stickY);
      dx = p.worldX - this.stickX;
      dy = p.worldY - this.stickY;
      len = STICK_RADIUS;
    }
    this.stickKnob.setPosition(this.stickX + dx, this.stickY + dy);
    const k = Math.min(1, len / STICK_RADIUS);
    if (k < DEADZONE) {
      touchInput.moveX = touchInput.moveY = 0;
      return;
    }
    // Rescale past the deadzone so small pushes still walk slowly.
    const s = (k - DEADZONE) / (1 - DEADZONE) / Math.max(len, 1e-6);
    touchInput.moveX = (p.worldX - this.stickX) * s;
    touchInput.moveY = (p.worldY - this.stickY) * s;
    const l = Math.hypot(touchInput.moveX, touchInput.moveY);
    if (l > 1) {
      touchInput.moveX /= l;
      touchInput.moveY /= l;
    }
  }

  private up(p: Phaser.Input.Pointer): void {
    if (p.id === this.stickPointer) {
      this.stickPointer = null;
      touchInput.moveX = touchInput.moveY = 0;
      this.stickBase.setVisible(false);
      this.stickKnob.setVisible(false);
      this.stickHint.setVisible(this.visible);
    }
    for (const b of this.buttons)
      if (b.pointer === p.id) {
        b.pointer = null;
        b.gfx.setAlpha(ALPHA_IDLE).setScale(1);
        if (b.id === 'jump') touchInput.jumpHeld = false;
      }
  }

  /** Lets go of everything (pause, scene change). */
  releaseAll(): void {
    this.stickPointer = null;
    this.stickBase.setVisible(false);
    this.stickKnob.setVisible(false);
    for (const b of this.buttons) {
      b.pointer = null;
      b.gfx.setAlpha(ALPHA_IDLE).setScale(1);
    }
    touchInput.release();
  }

  get shown(): boolean {
    return this.visible;
  }
}
