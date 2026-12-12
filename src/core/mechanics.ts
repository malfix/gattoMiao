import type { TideDef, WindDef } from '../level/schema';

// ---------------------------------------------------------------- crumbling planks
/** Seconds the planks shake once stood on, before giving way. */
export const CRUMBLE_SHAKE = 0.55;
/** Seconds the planks stay gone before coming back. */
export const CRUMBLE_GONE = 3;

export type CrumblePhase = 'solid' | 'shaking' | 'gone';

export interface CrumbleState {
  phase: CrumblePhase;
  timer: number;
}

export const makeCrumble = (): CrumbleState => ({ phase: 'solid', timer: 0 });

/**
 * Advances a crumbling plank. `stoodOn`: the cat stood on it this step; `blocked`: something
 * occupies its space (it cannot reappear into the cat). Returns 'fell' / 'back' on those changes.
 */
export function stepCrumble(s: CrumbleState, dt: number, stoodOn: boolean, blocked: boolean): 'fell' | 'back' | null {
  switch (s.phase) {
    case 'solid':
      if (stoodOn) {
        s.phase = 'shaking';
        s.timer = CRUMBLE_SHAKE;
      }
      return null;
    case 'shaking':
      s.timer -= dt;
      if (s.timer > 0) return null;
      s.phase = 'gone';
      s.timer = CRUMBLE_GONE;
      return 'fell';
    case 'gone':
      s.timer = Math.max(0, s.timer - dt);
      if (s.timer > 0 || blocked) return null;
      s.phase = 'solid';
      return 'back';
  }
}

// ---------------------------------------------------------------- wind
/** Seconds a gust takes to build up and to die down (inside its `on` time). */
export const GUST_RAMP = 0.3;
/** Seconds before a gust when leaves start stirring (a warning). */
export const GUST_WARN = 0.6;

/** Strength factor 0..1 of a wind at time t (s since the level started). */
export function gustFactor(w: Pick<WindDef, 'on' | 'off'>, t: number): number {
  if (w.off <= 0) return 1;
  const period = w.on + w.off;
  const p = ((t % period) + period) % period;
  if (p >= w.on) return 0;
  const ramp = Math.min(GUST_RAMP, w.on / 2);
  return Math.min(1, p / ramp, (w.on - p) / ramp);
}

/** True shortly before a gust starts (and while it blows). */
export function gustComing(w: Pick<WindDef, 'on' | 'off'>, t: number): boolean {
  if (w.off <= 0) return true;
  const period = w.on + w.off;
  const p = ((t % period) + period) % period;
  return p < w.on || p > period - GUST_WARN;
}

export const inWind = (w: WindDef, x: number, y: number): boolean => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.d;

/** Upward acceleration of an updraft (tiles/s²): beats gravity (30) so the cat rises. */
export const UPDRAFT_ACCEL = 46;
/** The updraft keeps lifting until this far above its `up` height (so the cat can land at `up`). */
export const UPDRAFT_OVERSHOOT = 0.45;
/** Fastest rise in an updraft, tiles/s. */
export const UPDRAFT_MAX_VZ = 6.5;

/** Upward acceleration on a cat at (x, y, z): from updrafts (winds with `up`) it is inside of, while below their top. */
export function updraftAt(winds: readonly WindDef[], t: number, x: number, y: number, z: number): number {
  let a = 0;
  for (const w of winds) {
    if (w.up === undefined || !inWind(w, x, y) || z > w.up + UPDRAFT_OVERSHOOT) continue;
    a = Math.max(a, UPDRAFT_ACCEL * gustFactor(w, t));
  }
  return a;
}

/** Total wind velocity at (x, y), tiles/s. */
export function windAt(winds: readonly WindDef[], t: number, x: number, y: number): { x: number; y: number } {
  let px = 0;
  let py = 0;
  for (const w of winds) {
    if (!inWind(w, x, y)) continue;
    const f = gustFactor(w, t) * w.strength;
    px += w.dx * f;
    py += w.dy * f;
  }
  return { x: px, y: py };
}

// ---------------------------------------------------------------- tide
/** Seconds the water takes to rise over the low ground, and to go back. */
export const TIDE_RISE = 1.5;
/** Above this flood factor, standing on low ground costs a life. */
export const TIDE_DANGER = 0.85;
/** Height of the ground the tide floods. */
export const TIDE_FLOODS = 1;

/** Flood factor 0..1 of the low ground at time t: dry, rising, flooded, falling, repeat. */
export function tideLevel(td: TideDef, t: number): number {
  const period = td.dry + TIDE_RISE + td.wet + TIDE_RISE;
  const p = ((t % period) + period) % period;
  if (p < td.dry) return 0;
  if (p < td.dry + TIDE_RISE) return (p - td.dry) / TIDE_RISE;
  if (p < td.dry + TIDE_RISE + td.wet) return 1;
  return 1 - (p - td.dry - TIDE_RISE - td.wet) / TIDE_RISE;
}

/** Seconds until the low ground is dangerous (0 if it is now). */
export function tideWarning(td: TideDef, t: number): number {
  const period = td.dry + TIDE_RISE + td.wet + TIDE_RISE;
  const p = ((t % period) + period) % period;
  const danger = td.dry + TIDE_RISE * TIDE_DANGER;
  if (tideLevel(td, t) >= TIDE_DANGER) return 0;
  return p < danger ? danger - p : period - p + danger;
}
