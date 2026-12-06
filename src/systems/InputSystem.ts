import Phaser from 'phaser';
import type { CatInput } from '../core/cat';

const DEADZONE = 0.25;
// Standard gamepad mapping.
const PAD = { A: 0, B: 1, X: 2, RB: 5 } as const;

type Action = 'jump' | 'dash' | 'scratch';

/**
 * Keyboard + gamepad → abstract actions.
 * Edge-triggered actions ("pressed") are latched until consumed by the next physics step,
 * so a quick tap between two steps is never lost.
 */
export class InputSystem {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private latched: Record<Action, boolean> = { jump: false, dash: false, scratch: false };
  private prevPad: Record<Action, boolean> = { jump: false, dash: false, scratch: false };

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,J,K,SHIFT') as Record<string, Phaser.Input.Keyboard.Key>;
    kb.addCapture('SPACE,UP,DOWN,LEFT,RIGHT');
    const latch = (key: string, a: Action) => this.keys[key]!.on('down', () => (this.latched[a] = true));
    latch('SPACE', 'jump');
    latch('K', 'dash');
    latch('SHIFT', 'dash');
    latch('J', 'scratch');
    // Key objects outlive a scene restart; drop our listeners so they do not pile up.
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const k of Object.values(this.keys)) k.removeAllListeners();
    });
  }

  private pad(): Phaser.Input.Gamepad.Gamepad | undefined {
    const gp = this.scene.input.gamepad;
    return gp && gp.total > 0 ? (gp.getPad(0) ?? undefined) : undefined;
  }

  /** Polls the gamepad for button edges. Call once per rendered frame. */
  poll(): void {
    const pad = this.pad();
    if (!pad) return;
    const now: Record<Action, boolean> = {
      jump: pad.isButtonDown(PAD.A),
      dash: pad.isButtonDown(PAD.B) || pad.isButtonDown(PAD.RB),
      scratch: pad.isButtonDown(PAD.X),
    };
    for (const k of Object.keys(now) as Action[]) {
      if (now[k] && !this.prevPad[k]) this.latched[k] = true;
    }
    this.prevPad = now;
  }

  /** Current input for one physics step; consumes latched presses. */
  read(): CatInput {
    const k = this.keys;
    let mx = (k.D!.isDown || k.RIGHT!.isDown ? 1 : 0) - (k.A!.isDown || k.LEFT!.isDown ? 1 : 0);
    let my = (k.S!.isDown || k.DOWN!.isDown ? 1 : 0) - (k.W!.isDown || k.UP!.isDown ? 1 : 0);
    let jumpHeld = k.SPACE!.isDown;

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
      jumpHeld ||= pad.isButtonDown(PAD.A);
    }

    const len = Math.hypot(mx, my);
    if (len > 1) {
      mx /= len;
      my /= len;
    }
    const out: CatInput = {
      moveX: mx,
      moveY: my,
      jumpPressed: this.latched.jump,
      jumpHeld,
      dashPressed: this.latched.dash,
      scratchPressed: this.latched.scratch,
    };
    this.latched.jump = this.latched.dash = this.latched.scratch = false;
    return out;
  }
}
