/**
 * Falling into the water, pure (no Phaser): the cat stops at the surface with a splash, struggles
 * to stay afloat for a while, splashing everywhere, then sinks; only then is the life lost.
 *
 * Depth is how far the feet are below the water surface, in world units (the cat is about 1.2
 * units tall on screen): a little under half the cat shows while it struggles.
 */
import { WATER_Z } from '../config';

/** Dip under with the impact and bob back up. */
export const SPLASH_TIME = 0.35;
/** Paddling to stay afloat. */
export const STRUGGLE_TIME = 2;
/** Going under. */
export const SINK_TIME = 0.9;
export const DROWN_TIME = SPLASH_TIME + STRUGGLE_TIME + SINK_TIME;

/** Feet depth while afloat, and when fully under. */
const FLOAT_DEPTH = 0.3;
const UNDER_DEPTH = 1.5;

export type DrownPhase = 'splash' | 'struggle' | 'sink' | 'done';

export interface DrownFrame {
  phase: DrownPhase;
  /** Feet below the water surface, world units. */
  depth: number;
  /** 0..1 progress through the current phase. */
  k: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);

export function drownAt(t: number): DrownFrame {
  if (t >= DROWN_TIME) return { phase: 'done', depth: UNDER_DEPTH, k: 1 };
  if (t < SPLASH_TIME) {
    const k = t / SPLASH_TIME;
    // Plunges to 0.6, bounces back up to the floating depth.
    const depth = k < 0.4 ? 0.6 * ease(k / 0.4) : 0.6 + (FLOAT_DEPTH - 0.6) * ease((k - 0.4) / 0.6);
    return { phase: 'splash', depth, k };
  }
  t -= SPLASH_TIME;
  if (t < STRUGGLE_TIME) {
    const k = t / STRUGGLE_TIME;
    // Frantic bobbing, slowly losing the fight; the bobbing fades in and out at the phase ends.
    const env = Math.min(1, k * 8, (1 - k) * 8);
    const depth = FLOAT_DEPTH + 0.08 * k + env * (0.07 * Math.sin(t * 15) + 0.03 * Math.sin(t * 37));
    return { phase: 'struggle', depth, k };
  }
  t -= STRUGGLE_TIME;
  if (t < SINK_TIME) {
    const k = Math.min(1, t / SINK_TIME);
    const from = FLOAT_DEPTH + 0.08;
    return { phase: 'sink', depth: from + (UNDER_DEPTH - from) * k * k, k };
  }
  return { phase: 'done', depth: UNDER_DEPTH, k: 1 };
}

/**
 * The falling cat has reached open water: no solid ground to land on above the surface.
 * `columnHeight` is the terrain height of the cell (0 = water), `groundBelow` the highest solid
 * under the feet (moving platforms, rafts) or null.
 */
export function touchesWater(z: number, vz: number, columnHeight: number, groundBelow: number | null): boolean {
  if (columnHeight > 0 || vz > 0 || z > WATER_Z) return false;
  return groundBelow === null || groundBelow < WATER_Z - 0.05;
}
