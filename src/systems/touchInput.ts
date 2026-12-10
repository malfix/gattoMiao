/**
 * State of the on-screen touch controls (written by ui/TouchControls, read by InputSystem).
 * Edge-triggered presses are latched until the next physics step consumes them.
 */
export const touchInput = {
  /** True once the player has used touch (controls are shown, hints name the buttons). */
  active: false,
  moveX: 0,
  moveY: 0,
  jumpHeld: false,
  latched: { jump: false, dash: false, scratch: false },

  /** Clears held state (e.g. when the game is paused or a scene restarts). */
  release(): void {
    this.moveX = this.moveY = 0;
    this.jumpHeld = false;
  },

  /** Returns and clears the latched presses. */
  consume(): { jump: boolean; dash: boolean; scratch: boolean } {
    const out = { ...this.latched };
    this.latched.jump = this.latched.dash = this.latched.scratch = false;
    return out;
  },
};

/** Likely a touch-first device (phone/tablet): show the controls before the first touch. */
export const isTouchDevice = (): boolean =>
  typeof window !== 'undefined' && navigator.maxTouchPoints > 0 && window.matchMedia?.('(pointer: coarse)').matches === true;

/** Button names used in hints while playing with touch. */
export const TOUCH_LABELS: Record<string, string> = {
  move: 'la levetta a sinistra',
  up: 'la levetta',
  down: 'la levetta',
  left: 'la levetta',
  right: 'la levetta',
  jump: 'il pulsante SALTO',
  dash: 'il pulsante SCATTO',
  scratch: 'il pulsante GRAFFIO',
  pause: 'il pulsante ❚❚',
};
