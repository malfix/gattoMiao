import type { PowerKind } from '../level/schema';

/**
 * The powers, one per world. All but the yarn ball last a while from the moment the cat touches them;
 * the ball rolls away once and leaves a woollen bridge behind for good.
 */
export const POWER_TIME: Record<Exclude<PowerKind, 'gomitolo'>, number> = {
  /** World 1, catnip: shows the hidden paw prints and the bell, wherever they are. */
  erba: 14,
  /** World 3, feather: hold jump to glide. */
  piuma: 15,
  /** World 4, firefly: every bridge of light or shadow is there, whatever the view. */
  lucciola: 14,
  /** World 5, shadow: enemies neither see nor hurt the cat. */
  ombra: 10,
};
/** The end of a power is announced this many seconds before. */
export const POWER_WARN = 3;
/** Seconds after the end before the thing grows back. */
export const POWER_REGROW = 3;
/** Fastest fall while gliding, tiles/s. */
export const GLIDE_FALL = 1.9;
/** Cells per second of the rolling yarn ball. */
export const YARN_SPEED = 9;

export interface ActivePower {
  kind: Exclude<PowerKind, 'gomitolo'>;
  left: number;
}

/** Counts a power down. Returns 'tick' once per second near the end, 'over' when it ends. */
export function stepPower(p: ActivePower, dt: number): 'tick' | 'over' | null {
  const before = p.left;
  p.left = Math.max(0, p.left - dt);
  if (p.left === 0) return 'over';
  return p.left < POWER_WARN && Math.ceil(before) !== Math.ceil(p.left) ? 'tick' : null;
}
