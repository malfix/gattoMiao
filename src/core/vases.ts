import { GRAVITY } from '../config';

/**
 * A vase: a paw pushes it one cell; over an edge it falls and breaks (or splashes). What it lands on
 * is the scene's business (scenes/game/life.ts). It always comes back to its place, so no level can
 * get stuck because of one. Pure logic, the vase stands at the centre (x, y) of a cell, base at z.
 */
export interface Vase {
  readonly home: { readonly x: number; readonly y: number; readonly z: number };
  x: number;
  y: number;
  z: number;
  mode: 'rest' | 'slide' | 'fall' | 'gone';
  /** Where the push takes it, and the ground there (0 = water). */
  tx: number;
  ty: number;
  tz: number;
  vz: number;
  /** Seconds at rest away from home, or since it broke. */
  timer: number;
}

export const VASE_R = 0.24;
export const VASE_H = 0.7;
const SLIDE_SPEED = 5;
/** A fall of this many tiles breaks it. */
const BREAK_DROP = 0.9;
/** Seconds before a broken vase is back. */
export const VASE_BACK = 9;
/** Seconds before a vase left lying around goes home. */
export const VASE_HOME = 25;
/** How far around the impact enemies are hit, tiles. */
export const SMASH_RANGE = 1.3;

export const makeVase = (x: number, y: number, z: number): Vase => ({ home: { x, y, z }, x, y, z, mode: 'rest', tx: x, ty: y, tz: z, vz: 0, timer: 0 });

/** What is in the cell the vase would move to: a wall, or the ground at or below its base. */
export type Probe = (x: number, y: number, z: number) => { blocked: boolean; top: number };

/** Pushes the vase away from (fromX, fromY), along the grid. False if something is in the way. */
export function pushVase(v: Vase, fromX: number, fromY: number, probe: Probe): boolean {
  if (v.mode !== 'rest') return false;
  const dx = v.x - fromX;
  const dy = v.y - fromY;
  const alongX = Math.abs(dx) >= Math.abs(dy);
  const tx = v.x + (alongX ? Math.sign(dx) || 1 : 0);
  const ty = v.y + (alongX ? 0 : Math.sign(dy));
  const p = probe(tx, ty, v.z);
  if (p.blocked) return false;
  Object.assign(v, { mode: 'slide', tx, ty, tz: p.top, timer: 0 });
  return true;
}

export type VaseEvent = 'landed' | 'smash' | 'splash' | 'back';

/** `held`: something keeps it where it is (a pressure plate). `free`: its place at home is empty. */
export function stepVase(v: Vase, dt: number, held: boolean, free: boolean): VaseEvent | null {
  switch (v.mode) {
    case 'slide': {
      const d = Math.hypot(v.tx - v.x, v.ty - v.y);
      const step = SLIDE_SPEED * dt;
      if (d > step) {
        v.x += ((v.tx - v.x) / d) * step;
        v.y += ((v.ty - v.y) / d) * step;
        return null;
      }
      v.x = v.tx;
      v.y = v.ty;
      if (v.tz >= v.z - 1e-6) {
        v.mode = 'rest';
        return 'landed';
      }
      v.mode = 'fall';
      v.vz = 0;
      return null;
    }
    case 'fall': {
      const drop = v.home.z - v.tz;
      v.vz -= GRAVITY * dt;
      v.z += v.vz * dt;
      if (v.z > v.tz) return null;
      v.z = v.tz;
      v.timer = 0;
      if (v.tz > 0 && drop < BREAK_DROP) {
        v.mode = 'rest';
        return 'landed';
      }
      v.mode = 'gone';
      return v.tz > 0 ? 'smash' : 'splash';
    }
    case 'rest':
      if ((v.x === v.home.x && v.y === v.home.y) || held) {
        v.timer = 0;
        return null;
      }
      v.timer += dt;
      return v.timer >= VASE_HOME && free ? goHome(v) : null;
    case 'gone':
      v.timer += dt;
      return v.timer >= VASE_BACK && free ? goHome(v) : null;
  }
}

function goHome(v: Vase): 'back' {
  Object.assign(v, { x: v.home.x, y: v.home.y, z: v.home.z, mode: 'rest', timer: 0, vz: 0 });
  return 'back';
}
