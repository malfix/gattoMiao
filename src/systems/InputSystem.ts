import Phaser from 'phaser';
import type { CatInput } from '../core/cat';
import { actionOfKey, type KeyAction } from '../core/keyBindings';
import { keyBindings, padBindings } from './settings';
import { notePadUse } from './haptics';
import { touchInput } from './touchInput';

const DEADZONE = 0.25;

type Action = 'jump' | 'dash' | 'scratch' | 'meow';
const EDGE_ACTIONS: readonly Action[] = ['jump', 'dash', 'scratch', 'meow'];

/**
 * Keyboard + gamepad + touch → abstract actions, using the remappable bindings.
 * Keys are tracked by KeyboardEvent.code with window listeners (not Phaser keys), so releases are
 * seen even while the game scene is paused and nothing stays stuck after a pause.
 * Edge-triggered actions ("pressed") are latched until consumed by the next physics step,
 * so a quick tap between two steps is never lost.
 */
export class InputSystem {
  /** Codes of the keys currently held. */
  private held = new Set<string>();
  private latched: Record<Action, boolean> = { jump: false, dash: false, scratch: false, meow: false };
  private prevPad: Record<Action, boolean> = { jump: false, dash: false, scratch: false, meow: false };
  private prevPadTurn = { rotateLeft: false, rotateRight: false };
  /** View turns asked for since the last consumeTurn(): -1 per ⟲, +1 per ⟳. */
  private turns = 0;

  constructor(private scene: Phaser.Scene) {
    const onDown = (e: KeyboardEvent) => {
      const action = actionOfKey(keyBindings.get(), e.code);
      if (!action) return;
      // Bound keys must not scroll the page or trigger browser shortcuts.
      if (action !== 'pause') e.preventDefault();
      this.held.add(e.code);
      if (!e.repeat && (EDGE_ACTIONS as readonly string[]).includes(action)) this.latched[action as Action] = true;
      // Turns pressed in the pause menu are dropped, not replayed on resume.
      if (!e.repeat && action === 'rotateLeft' && scene.sys.isActive()) this.turns--;
      if (!e.repeat && action === 'rotateRight' && scene.sys.isActive()) this.turns++;
    };
    const onUp = (e: KeyboardEvent) => this.held.delete(e.code);
    const onBlur = () => this.held.clear();
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    });
  }

  private isHeld(action: KeyAction): boolean {
    return keyBindings.get()[action].some((c) => c !== null && this.held.has(c));
  }

  private pad(): Phaser.Input.Gamepad.Gamepad | undefined {
    const gp = this.scene.input.gamepad;
    return gp && gp.total > 0 ? (gp.getPad(0) ?? undefined) : undefined;
  }

  /** Polls the gamepad for button edges. Call once per rendered frame. */
  poll(): void {
    const pad = this.pad();
    if (!pad) return;
    if (pad.buttons.some((b) => b.pressed) || Math.hypot(pad.leftStick.x, pad.leftStick.y) > 0.3) notePadUse(pad.index);
    const now: Record<Action, boolean> = {
      jump: padBindings.isDown(pad, 'jump'),
      dash: padBindings.isDown(pad, 'dash'),
      scratch: padBindings.isDown(pad, 'scratch'),
      meow: padBindings.isDown(pad, 'meow'),
    };
    for (const k of EDGE_ACTIONS) {
      if (now[k] && !this.prevPad[k]) this.latched[k] = true;
    }
    this.prevPad = now;
    const turn = { rotateLeft: padBindings.isDown(pad, 'rotateLeft'), rotateRight: padBindings.isDown(pad, 'rotateRight') };
    if (turn.rotateLeft && !this.prevPadTurn.rotateLeft) this.turns--;
    if (turn.rotateRight && !this.prevPadTurn.rotateRight) this.turns++;
    this.prevPadTurn = turn;
  }

  /**
   * Quarter turns of the view asked for since the last call (keys, gamepad shoulders, touch
   * buttons), clockwise positive. Read once per rendered frame, not per physics step.
   */
  consumeTurn(): number {
    const n = this.turns + touchInput.turns;
    this.turns = 0;
    touchInput.turns = 0;
    return n;
  }

  /** Current input for one physics step; consumes latched presses. */
  read(): CatInput {
    let mx = (this.isHeld('right') ? 1 : 0) - (this.isHeld('left') ? 1 : 0);
    let my = (this.isHeld('down') ? 1 : 0) - (this.isHeld('up') ? 1 : 0);
    let jumpHeld = this.isHeld('jump');

    const pad = this.pad();
    if (pad) {
      const sx = pad.leftStick.x;
      const sy = pad.leftStick.y;
      if (Math.hypot(sx, sy) > DEADZONE) {
        mx = sx;
        my = sy;
      } else if (pad.left || pad.right || pad.up || pad.down) {
        mx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0);
        my = (pad.down ? 1 : 0) - (pad.up ? 1 : 0);
      }
      jumpHeld ||= padBindings.isDown(pad, 'jump');
    }

    // On-screen touch controls.
    if (touchInput.moveX !== 0 || touchInput.moveY !== 0) {
      mx = touchInput.moveX;
      my = touchInput.moveY;
    }
    jumpHeld ||= touchInput.jumpHeld;
    const tap = touchInput.consume();

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const out: CatInput = {
      moveX: mx,
      moveY: my,
      jumpPressed: this.latched.jump || tap.jump,
      jumpHeld,
      dashPressed: this.latched.dash || tap.dash,
      scratchPressed: this.latched.scratch || tap.scratch,
      meowPressed: this.latched.meow || tap.meow,
    };
    this.latched.jump = this.latched.dash = this.latched.scratch = this.latched.meow = false;
    return out;
  }
}
