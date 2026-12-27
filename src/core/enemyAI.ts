import type { EnemyType } from '../level/schema';
import { makePatrol, patrolPosition, stepPatrol, type Patrol } from './patrol';

/**
 * Enemy behaviour, pure (no Phaser): every enemy follows its patrol path, each type with a twist.
 * - granchio (crab): spots a cat nearby on its own ground level and scuttles after it, never
 *   leaving the flat ground of its path (and at most LEASH cells from it); then walks back.
 * - riccio (hedgehog): every so often trembles, then curls into a spiky ball for a while.
 *   Curled, scratches bounce off: it can only be jumped over or waited out.
 * - rana (frog): really hops: it moves in leaps, resting between them, and mid-leap it is high
 *   enough for the cat to run underneath.
 */
export type EnemyMode = 'patrol' | 'spotted' | 'chase' | 'return' | 'warn' | 'curl' | 'hop' | 'rest' | 'tired' | 'stun' | 'lured';

export interface EnemyBrain {
  type: EnemyType;
  patrol: Patrol;
  x: number;
  y: number;
  /** Height above the ground (frog leaps), tiles. */
  lift: number;
  mode: EnemyMode;
  /** Seconds left in the current timed mode (spotted, warn, curl, hop, rest), or time walked (patrol). */
  timer: number;
  /** Crab: where to walk back to after a chase (a point on its path) and the path distance there. */
  homeX: number;
  homeY: number;
  homeS: number;
  /** Crab: the ground height it may move on. */
  groundH: number;
  /** Scratches it can still take (the rival cat takes two). */
  hp: number;
  /** Where it heard a meow (mode 'lured'). */
  lureX: number;
  lureY: number;
}

/** What an enemy knows about the world each step. */
export interface EnemySense {
  catX: number;
  catY: number;
  catZ: number;
  /** Ground height under the enemy's path. */
  groundZ: number;
  /** Column height of a cell. */
  heightAt(cx: number, cy: number): number;
}

/** Pause at each end of the patrol (telegraphs the turn). */
export const DWELL = 0.4;

// --- crab
export const CHASE_RANGE = 2.6;
/** The chase stops once the cat is this far, or off the crab's ground. */
export const CHASE_GIVE_UP = 4;
export const CHASE_SPEED_FACTOR = 1.7;
export const CHASE_MAX_SPEED = 3.4;
/** "!" moment before the chase, seconds. */
export const SPOT_TIME = 0.35;
/** Cells away from the path bounding box a chase may reach. */
export const LEASH = 1.5;
/** Body half-size the crab keeps inside its allowed cells. */
const CRAB_R = 0.3;
/** After a chase, it ignores the cat this long (no instant re-chase while walking home). */
const CHASE_COOLDOWN = 1.2;

// --- hedgehog
export const HOG_WALK = 2.6;
export const HOG_WARN = 0.45;
export const HOG_CURL = 1.6;

// --- frog
export const HOP_TIME = 0.42;
export const HOP_REST = 0.55;
export const HOP_LEN = 1;
export const HOP_HEIGHT = 0.75;

export function makeBrain(type: EnemyType, path: readonly (readonly [number, number])[], speed: number, groundH = 0): EnemyBrain {
  // Path waypoints are cells; enemies walk through cell centres.
  const pts = path.map(([x, y]) => [x + 0.5, y + 0.5] as const);
  const patrol = makePatrol(pts, type === 'rana' ? HOP_LEN / HOP_TIME : speed, DWELL);
  const p = patrolPosition(patrol);
  return {
    type,
    patrol,
    x: p.x,
    y: p.y,
    lift: 0,
    mode: type === 'rana' ? 'rest' : 'patrol',
    timer: type === 'rana' ? HOP_REST : 0,
    homeX: p.x,
    homeY: p.y,
    homeS: 0,
    groundH,
    hp: type === 'gatto' ? 2 : 1,
    lureX: p.x,
    lureY: p.y,
  };
}

/** Curled hedgehogs shrug off scratches. */
export const isVulnerable = (b: EnemyBrain): boolean => b.mode !== 'curl';

/** Seconds of the patrol cooldown left after a chase (kept in timer while patrolling as a negative). */
const cooling = (b: EnemyBrain) => b.mode === 'patrol' && b.timer < 0;

export function stepBrain(b: EnemyBrain, dt: number, s: EnemySense): void {
  switch (b.type) {
    case 'granchio':
      return stepCrab(b, dt, s);
    case 'riccio':
      return stepHog(b, dt);
    case 'rana':
      return stepFrog(b, dt);
    case 'gatto':
      return stepRival(b, dt, s);
  }
}

// ---------------------------------------------------------------- rival cat
/** The rival cat: sees further than the crab and runs faster, but tires after a chase. */
export const RIVAL = { range: 3.4, speedFactor: 2.1, maxSpeed: 4, spot: 0.3, chaseTime: 1.6, tiredTime: 1.1, stunTime: 1.3 };

function stepRival(b: EnemyBrain, dt: number, s: EnemySense): void {
  const dist = Math.hypot(s.catX - b.x, s.catY - b.y);
  switch (b.mode) {
    case 'chase':
      b.timer -= dt;
      if (b.timer <= 0 || dist > CHASE_GIVE_UP + 1 || !catOnGround(s)) {
        b.mode = 'tired';
        b.timer = RIVAL.tiredTime;
        return;
      }
      crabMove(b, s, s.catX, s.catY, Math.min(RIVAL.maxSpeed, b.patrol.speed * RIVAL.speedFactor), dt);
      return;
    case 'tired':
    case 'stun':
      b.timer -= dt;
      if (b.timer <= 0) b.mode = 'return';
      return;
    case 'spotted':
      b.timer -= dt;
      if (b.timer <= 0) {
        b.mode = 'chase';
        b.timer = RIVAL.chaseTime;
      }
      return;
    case 'patrol':
      if (b.timer < 0) b.timer = Math.min(0, b.timer + dt);
      if (!cooling(b) && dist < RIVAL.range && catOnGround(s) && s.heightAt(Math.floor(s.catX), Math.floor(s.catY)) === b.groundH) {
        b.homeX = b.x;
        b.homeY = b.y;
        b.homeS = b.patrol.s;
        b.mode = 'spotted';
        b.timer = RIVAL.spot;
        return;
      }
      walk(b, dt);
      return;
    default:
      // return: same as the crab
      return stepCrab(b, dt, s);
  }
}

/**
 * A scratch landed. Returns true if it finished the enemy; a rival cat with hp left is stunned
 * instead (still, harmless, for RIVAL.stunTime).
 */
export function hitBrain(b: EnemyBrain): boolean {
  b.hp--;
  if (b.hp <= 0) return true;
  b.mode = 'stun';
  b.timer = RIVAL.stunTime;
  return false;
}

/** Stunned rival cats do not hurt. */
export const isHarmless = (b: EnemyBrain): boolean => b.mode === 'stun';

/** How long a meow keeps an enemy busy, seconds. */
export const LURE_TIME = 3.2;
export const FROG_FREEZE = 1.8;

/**
 * A meow from (x, y). Crabs and rival cats go and look there, too curious to notice the cat meanwhile
 * (not while they are chasing it); hedgehogs curl up; frogs sit still. True if it had an effect.
 */
export function hearMeow(b: EnemyBrain, x: number, y: number): boolean {
  if (b.type === 'riccio') {
    if (b.mode !== 'patrol') return false;
    b.mode = 'warn';
    b.timer = HOG_WARN;
    return true;
  }
  if (b.type === 'rana') {
    if (b.mode !== 'rest') return false;
    b.timer = FROG_FREEZE;
    return true;
  }
  if (b.mode === 'patrol') {
    b.homeX = b.x;
    b.homeY = b.y;
    b.homeS = b.patrol.s;
  } else if (b.mode !== 'return' && b.mode !== 'lured') return false;
  b.mode = 'lured';
  b.timer = LURE_TIME;
  b.lureX = x;
  b.lureY = y;
  return true;
}

function walk(b: EnemyBrain, dt: number): void {
  const p = stepPatrol(b.patrol, dt);
  b.x = p.x;
  b.y = p.y;
}

// ---------------------------------------------------------------- crab
/** Axis-aligned area the crab may roam: path bounding box grown by LEASH, cells of its own height only. */
function crabMayStand(b: EnemyBrain, s: EnemySense, x: number, y: number): boolean {
  const pts = b.patrol.points;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [px, py] of pts) {
    minX = Math.min(minX, px);
    maxX = Math.max(maxX, px);
    minY = Math.min(minY, py);
    maxY = Math.max(maxY, py);
  }
  if (x < minX - LEASH || x > maxX + LEASH || y < minY - LEASH || y > maxY + LEASH) return false;
  for (const cx of [Math.floor(x - CRAB_R), Math.floor(x + CRAB_R)])
    for (const cy of [Math.floor(y - CRAB_R), Math.floor(y + CRAB_R)]) if (s.heightAt(cx, cy) !== b.groundH) return false;
  return true;
}

/** Moves towards (tx, ty) at speed, sliding along the edge of the allowed area. Returns true on arrival. */
function crabMove(b: EnemyBrain, s: EnemySense, tx: number, ty: number, speed: number, dt: number): boolean {
  const dx = tx - b.x;
  const dy = ty - b.y;
  const d = Math.hypot(dx, dy);
  const step = speed * dt;
  if (d <= step) {
    if (crabMayStand(b, s, tx, ty)) {
      b.x = tx;
      b.y = ty;
      return true;
    }
  }
  const mx = d > 0 ? (dx / d) * Math.min(step, d) : 0;
  const my = d > 0 ? (dy / d) * Math.min(step, d) : 0;
  if (crabMayStand(b, s, b.x + mx, b.y)) b.x += mx;
  if (crabMayStand(b, s, b.x, b.y + my)) b.y += my;
  return false;
}

const catOnGround = (s: EnemySense) => Math.abs(s.catZ - s.groundZ) < 0.6;

function stepCrab(b: EnemyBrain, dt: number, s: EnemySense): void {
  const dist = Math.hypot(s.catX - b.x, s.catY - b.y);
  const chaseSpeed = Math.min(CHASE_MAX_SPEED, b.patrol.speed * CHASE_SPEED_FACTOR);
  switch (b.mode) {
    case 'patrol':
      if (b.timer < 0) b.timer = Math.min(0, b.timer + dt);
      if (!cooling(b) && dist < CHASE_RANGE && catOnGround(s) && s.heightAt(Math.floor(s.catX), Math.floor(s.catY)) === b.groundH) {
        b.homeX = b.x;
        b.homeY = b.y;
        b.homeS = b.patrol.s;
        b.mode = 'spotted';
        b.timer = SPOT_TIME;
        return;
      }
      walk(b, dt);
      return;
    case 'spotted':
      b.timer -= dt;
      if (b.timer <= 0) b.mode = 'chase';
      return;
    case 'chase':
      if (dist > CHASE_GIVE_UP || !catOnGround(s)) {
        b.mode = 'return';
        return;
      }
      crabMove(b, s, s.catX, s.catY, chaseSpeed, dt);
      return;
    case 'lured':
      b.timer -= dt;
      if (b.timer <= 0) b.mode = 'return';
      else crabMove(b, s, b.lureX, b.lureY, b.patrol.speed * 1.4, dt);
      return;
    case 'return':
      if (crabMove(b, s, b.homeX, b.homeY, b.patrol.speed, dt)) {
        b.patrol.s = b.homeS;
        b.mode = 'patrol';
        b.timer = -CHASE_COOLDOWN;
      }
      return;
    default:
      b.mode = 'patrol';
  }
}

// ---------------------------------------------------------------- hedgehog
function stepHog(b: EnemyBrain, dt: number): void {
  switch (b.mode) {
    case 'patrol':
      b.timer += dt;
      if (b.timer >= HOG_WALK) {
        b.mode = 'warn';
        b.timer = HOG_WARN;
        return;
      }
      walk(b, dt);
      return;
    case 'warn':
      b.timer -= dt;
      if (b.timer <= 0) {
        b.mode = 'curl';
        b.timer = HOG_CURL;
      }
      return;
    case 'curl':
      b.timer -= dt;
      if (b.timer <= 0) {
        b.mode = 'patrol';
        b.timer = 0;
      }
      return;
    default:
      b.mode = 'patrol';
      b.timer = 0;
  }
}

// ---------------------------------------------------------------- frog
function stepFrog(b: EnemyBrain, dt: number): void {
  if (b.mode === 'rest') {
    b.timer -= dt;
    b.lift = 0;
    if (b.timer <= 0) {
      b.mode = 'hop';
      b.timer = HOP_TIME;
    }
    return;
  }
  // hop
  const used = Math.min(dt, b.timer);
  walk(b, used);
  b.timer -= used;
  const t = 1 - b.timer / HOP_TIME;
  b.lift = Math.sin(Math.min(1, t) * Math.PI) * HOP_HEIGHT;
  if (b.timer <= 0) {
    b.lift = 0;
    b.mode = 'rest';
    b.timer = HOP_REST;
  }
}
