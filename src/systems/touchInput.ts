import { t } from '../core/i18n';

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
  latched: { jump: false, dash: false, scratch: false, meow: false },
  /** View turns asked for by the ⟲ / ⟳ buttons, clockwise positive (read by InputSystem.consumeTurn). */
  turns: 0,

  /** Clears held state (e.g. when the game is paused or a scene restarts). */
  release(): void {
    this.moveX = this.moveY = 0;
    this.jumpHeld = false;
  },

  /** Returns and clears the latched presses. */
  consume(): { jump: boolean; dash: boolean; scratch: boolean; meow: boolean } {
    const out = { ...this.latched };
    this.latched.jump = this.latched.dash = this.latched.scratch = this.latched.meow = false;
    return out;
  },
};

/** Likely a touch-first device (phone/tablet): show the controls before the first touch. */
// Coarse primary pointer only: Safari can report maxTouchPoints = 0 while still being a touch device.
export const isTouchDevice = (): boolean => typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;

/** Button names used in hints while playing with touch, in the current language. */
export const touchLabels = (): Record<string, string> => {
  const stick = t('touch.hint.stick');
  return {
    move: t('touch.hint.move'),
    up: stick,
    down: stick,
    left: stick,
    right: stick,
    jump: t('touch.hint.jump'),
    dash: t('touch.hint.dash'),
    scratch: t('touch.hint.scratch'),
    meow: t('touch.hint.meow'),
    pause: t('touch.hint.pause'),
    rotateLeft: '⟲',
    rotateRight: '⟳',
  };
};
