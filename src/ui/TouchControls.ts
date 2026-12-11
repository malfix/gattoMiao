import Phaser from 'phaser';
import { VIEW } from '../render/hidpi';
import { t } from '../core/i18n';
import { isTouchDevice, touchInput } from '../systems/touchInput';

/** Stick travel in px for full speed. */
const STICK_RADIUS = 62;
const DEADZONE = 0.18;
const ALPHA_IDLE = 0.32;
const ALPHA_DOWN = 0.7;
const DEPTH = 1000;

type ButtonId = 'jump' | 'dash' | 'scratch' | 'pause';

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
 * the left half, drag) and jump / dash / scratch / pause buttons on the right. Multi-touch.
 * Hidden until the device looks touch-first or the player touches the screen.
 */
export class TouchControls {
  private buttons: Button[] = [];
  private stickBase: Phaser.GameObjects.Arc;
  private stickKnob: Phaser.GameObjects.Arc;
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
    const { width: w, height: h } = VIEW;
    scene.input.addPointer(3); // up to 4 simultaneous touches
    this.stickBase = scene.add.circle(0, 0, STICK_RADIUS, 0xffffff, 0.12).setStrokeStyle(3, 0xffffff, 0.35).setDepth(DEPTH).setVisible(false);
    this.stickKnob = scene.add.circle(0, 0, 28, 0xffffff, 0.45).setDepth(DEPTH).setVisible(false);
    this.addButton('jump', w - 88, h - 88, 50, t('touch.jump'));
    this.addButton('dash', w - 200, h - 62, 38, t('touch.dash'));
    this.addButton('scratch', w - 126, h - 196, 38, t('touch.scratch'));
    this.addButton('pause', w - 40, 70, 24, '❚❚');

    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.down(p));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => this.move(p));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.up(p));
    scene.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => this.up(p));
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.releaseAll());

    this.setVisible(touchInput.active || isTouchDevice());
  }

  private addButton(id: ButtonId, x: number, y: number, r: number, label: string): void {
    const ring = this.scene.add.circle(0, 0, r, 0x1d1a24, 0.35).setStrokeStyle(3, 0xffffff, 0.8);
    const text = this.scene.add
      .text(0, 0, label, { fontFamily: 'monospace', fontSize: id === 'pause' ? '18px' : `${Math.round(r * 0.36)}px`, color: '#ffffff' })
      .setOrigin(0.5);
    const gfx = this.scene.add.container(x, y, [ring, text]).setDepth(DEPTH).setAlpha(ALPHA_IDLE);
    this.buttons.push({ id, x, y, r, gfx, pointer: null });
  }

  private setVisible(v: boolean): void {
    this.visible = v;
    for (const b of this.buttons) b.gfx.setVisible(v);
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
    const b = this.buttons.find((b) => Phaser.Math.Distance.Between(p.worldX, p.worldY, b.x, b.y) < b.r * 1.35);
    if (b?.id === 'pause') {
      this.onPause();
      return;
    }
    if (this.blocked()) return;
    if (b) {
      b.pointer = p.id;
      b.gfx.setAlpha(ALPHA_DOWN).setScale(0.92);
      if (b.id === 'jump') touchInput.jumpHeld = true;
      touchInput.latched[b.id] = true;
      return;
    }
    if (p.worldX < VIEW.width * 0.55 && this.stickPointer === null) {
      this.stickPointer = p.id;
      this.stickX = p.worldX;
      this.stickY = p.worldY;
      this.stickBase.setPosition(p.worldX, p.worldY).setVisible(true);
      this.stickKnob.setPosition(p.worldX, p.worldY).setVisible(true);
    }
  }

  private move(p: Phaser.Input.Pointer): void {
    if (p.id !== this.stickPointer) return;
    let dx = p.worldX - this.stickX;
    let dy = p.worldY - this.stickY;
    const len = Math.hypot(dx, dy);
    if (len > STICK_RADIUS) {
      dx *= STICK_RADIUS / len;
      dy *= STICK_RADIUS / len;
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
