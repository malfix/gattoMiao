/**
 * Force feedback: what each game event feels like on a gamepad (dual-rumble) and on a phone.
 *
 * A pad has two motors: `strong` is the heavy low-frequency one (weight, impacts, damage), `weak`
 * the light high-frequency one (clicks, textures, small pickups). Design rules:
 * - nothing on every jump or footstep: constant buzzing tires the hands and drowns the signals
 *   that matter;
 * - the more an event matters, the more `strong` it uses: getting hurt and the boss are the peaks;
 * - short (≤ 150 ms) for actions, longer only for the moments that end something (boss down,
 *   level cleared, sinking).
 * Phones cannot set the strength, only the duration, so only the events that already buzzed on
 * phones keep a `phone` pattern.
 */
export interface RumbleEffect {
  /** Low-frequency motor, 0..1 at the designed strength. */
  strong: number;
  /** High-frequency motor, 0..1 at the designed strength. */
  weak: number;
  /** Duration, ms. */
  ms: number;
  /** navigator.vibrate pattern on phones (none = no phone vibration for this event). */
  phone?: number | number[];
}

export const RUMBLE = {
  /** Second jump in the air: a light flick. */
  doubleJump: { strong: 0, weak: 0.18, ms: 40 },
  /** Dash burst. */
  dash: { strong: 0.12, weak: 0.3, ms: 70 },
  /** Pulling up onto a ledge: a short grip. */
  grab: { strong: 0.1, weak: 0.25, ms: 50 },
  /** Hard landing after a long fall; scaled by the fall (see landingAmount()). */
  land: { strong: 0.45, weak: 0.15, ms: 90 },
  /** Bounce on a mushroom. */
  bounce: { strong: 0.15, weak: 0.35, ms: 80 },
  /** Through a cardboard box. */
  box: { strong: 0.12, weak: 0.3, ms: 80 },
  /** Old planks giving way. */
  crumble: { strong: 0.3, weak: 0.15, ms: 120 },
  /** Fish picked up: a subtle tick (many per level). */
  fish: { strong: 0, weak: 0.12, ms: 30 },
  /** Golden bell or paw print: a small reward. */
  bell: { strong: 0.15, weak: 0.4, ms: 120 },
  /** The voice: a short purr in the throat. */
  meow: { strong: 0, weak: 0.22, ms: 90, phone: 12 },
  checkpoint: { strong: 0.1, weak: 0.3, ms: 100 },
  /** Last fish taken, the cat bed opens. */
  exitOpen: { strong: 0.2, weak: 0.35, ms: 150 },
  /** Scratch breaks a crate. */
  crate: { strong: 0.3, weak: 0.4, ms: 70 },
  /** Scratch pulls a lever. */
  lever: { strong: 0.2, weak: 0.3, ms: 120 },
  /** Scratch knocks out an enemy (or stuns a rival cat). */
  enemyHit: { strong: 0.5, weak: 0.6, ms: 90 },
  /** Scratch hits the dazed boss. */
  bossHit: { strong: 0.8, weak: 0.8, ms: 150, phone: 50 },
  /** The gull slams the ground. */
  bossSlam: { strong: 0.55, weak: 0.2, ms: 200 },
  /** Boss defeated: the longest, strongest rumble of the game. */
  bossDown: { strong: 1, weak: 0.6, ms: 450 },
  /** The cat is hurt and loses a life. */
  hurt: { strong: 0.7, weak: 0.5, ms: 220, phone: [40, 30, 60] },
  /** Splash into the water. */
  splash: { strong: 0.4, weak: 0.25, ms: 150, phone: 30 },
  /** Level cleared: a soft, warm purr. */
  clear: { strong: 0.25, weak: 0.45, ms: 300 },
} satisfies Record<string, RumbleEffect>;

export type RumbleName = keyof typeof RUMBLE;

/** Setting level (0..10) that plays the table exactly as designed. */
export const RUMBLE_DESIGN_LEVEL = 6;

/**
 * Effect scaled by the player's setting (0 = off, 6 = as designed, 10 = strongest) and by an
 * optional per-event amount 0..1 (e.g. how hard a landing was). Magnitudes are clamped to 1.
 * Returns null when nothing should play.
 */
export function scaleRumble(e: RumbleEffect, level: number, amount = 1): RumbleEffect | null {
  const k = (Math.max(0, Math.min(10, level)) / RUMBLE_DESIGN_LEVEL) * Math.max(0, Math.min(1, amount));
  if (k <= 0 || e.ms <= 0) return null;
  const strong = Math.min(1, e.strong * k);
  const weak = Math.min(1, e.weak * k);
  if (strong < 0.01 && weak < 0.01) return null;
  return { strong, weak, ms: e.ms, phone: e.phone };
}

/** Landing amount 0..1 from the landing strength (0..1, CatView): only real falls rumble. */
export function landingAmount(k: number): number {
  return k < 0.5 ? 0 : (k - 0.5) / 0.5 * 0.7 + 0.3;
}
