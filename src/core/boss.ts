/**
 * The seagull boss of the last level, pure (no Phaser). It circles high over its arena dropping
 * stones on the cat, then marks a spot and dives at it. After the dive it stands dazed on the
 * ground: that is the moment to scratch it. Three hits; each makes it faster.
 *
 * Phases: circle → aim → dive → dazed → rise → circle ... → down (defeated).
 *
 * The flight is shaped to read as a bird rather than a point on a circle: the orbit breathes in
 * and out and the speed surges, it soars up and down on the wind, brakes and climbs to wind up
 * before the dive, drops into the dive slowly then fast, and takes off steeply.
 */
export type BossPhase = 'circle' | 'aim' | 'dive' | 'dazed' | 'rise' | 'down';

export interface Stone {
  /** Landing point and the ground height there. */
  x: number;
  y: number;
  groundZ: number;
  /** Seconds until it lands. */
  t: number;
}

export interface Boss {
  phase: BossPhase;
  timer: number;
  hp: number;
  /** Arena centre and radius of the circling flight. */
  cx: number;
  cy: number;
  radius: number;
  /** Position; z is height above the arena floor (absolute world z). */
  x: number;
  y: number;
  z: number;
  /** Angle along the circle. */
  angle: number;
  /** Dive target and where the dive started. */
  tx: number;
  ty: number;
  sx: number;
  sy: number;
  sz: number;
  stones: Stone[];
  /** Seconds to the next stone while circling. */
  stoneTimer: number;
  /** Arena floor height (z when standing). */
  floorZ: number;
  /** Dives still to chain without circling (last phase: two dives in a row). */
  chain: number;
  /** Phase after the next rise: back to circling, or straight into another aim. */
  afterRise: 'circle' | 'aim';
  /** Pace multiplier (the crow of world 2 is faster): circling, stones, dazed time. */
  pace: number;
  /** Seconds since the current circle phase started (drives the soaring). */
  clock: number;
  /** Length of the current aim and the height it started from. */
  aimTime: number;
  az: number;
}

export const BOSS_HP = 3;
export const FLY_HEIGHT = 4.2;
export const CIRCLE_SPEED = 0.9; // rad/s
export const STONE_FALL = 0.9;
export const STONE_RADIUS = 0.45;
export const AIM_TIME = 0.8;
export const DIVE_TIME = 0.5;
export const RISE_TIME = 0.7;
/** Aim time of a chained dive (shorter: it is already angry). */
export const CHAIN_AIM_TIME = 0.55;
/** Hit radius of the boss body (touching it hurts, except while dazed). */
export const BOSS_RADIUS = 0.45;
/** Soaring: height swing (world units) and its angular speed while circling. */
export const SOAR = 0.35;
const SOAR_RATE = 1.4;
/** How much the orbit breathes in and out, and how much the speed surges. */
const ORBIT_SWING = 0.12;
const SPEED_SWING = 0.3;
/** Height gained while aiming (the wind-up before the dive), and the time spent braking. */
export const WINDUP = 0.8;
const BRAKE_TIME = 0.35;

/** Circle time and dazed time shrink, stones come faster, as hp drops. */
export const circleTime = (hp: number) => 2.2 + hp * 0.5;
export const dazedTime = (hp: number) => 1.6 + hp * 0.25;
export const stoneEvery = (hp: number) => 0.7 + hp * 0.25;

export function makeBoss(cx: number, cy: number, radius: number, floorZ: number, pace = 1): Boss {
  const b: Boss = {
    phase: 'circle',
    timer: circleTime(BOSS_HP),
    hp: BOSS_HP,
    cx,
    cy,
    radius,
    x: cx + radius,
    y: cy,
    z: floorZ + FLY_HEIGHT,
    angle: 0,
    tx: cx,
    ty: cy,
    sx: cx,
    sy: cy,
    sz: floorZ + FLY_HEIGHT,
    stones: [],
    stoneTimer: stoneEvery(BOSS_HP),
    floorZ,
    chain: 0,
    afterRise: 'circle',
    pace,
    clock: 0,
    aimTime: AIM_TIME,
    az: floorZ + FLY_HEIGHT,
  };
  placeOnOrbit(b);
  return b;
}

/** Orbit radius at an angle: it breathes in and out (three lobes). */
const orbitR = (b: Boss, angle: number) => b.radius * (1 + ORBIT_SWING * Math.sin(3 * angle + 1));
/** Angular speed while circling: faster as hp drops, surging along the orbit. */
const orbitW = (b: Boss) => CIRCLE_SPEED * (1 + (BOSS_HP - b.hp) * 0.25) * (1 + SPEED_SWING * Math.sin(2 * b.angle));

function placeOnOrbit(b: Boss): void {
  const r = orbitR(b, b.angle);
  b.x = b.cx + Math.cos(b.angle) * r;
  b.y = b.cy + Math.sin(b.angle) * r;
}

export interface BossSense {
  catX: number;
  catY: number;
  /** Ground height under a point (where stones land). */
  groundAt(x: number, y: number): number;
}

export interface BossEvents {
  /** Stones that landed this step (for effects and hurting). */
  landed: Stone[];
  /** The dive hit the ground this step. */
  slammed: boolean;
  /** It started aiming this step (the moment for a warning cry). */
  aimed: boolean;
}

const ease = (t: number) => t * t * (3 - 2 * t);

export function stepBoss(b: Boss, dt: number, s: BossSense): BossEvents {
  const ev: BossEvents = { landed: [], slammed: false, aimed: false };
  // Stones in flight.
  dt *= b.pace;
  for (const st of b.stones) st.t -= dt;
  ev.landed = b.stones.filter((st) => st.t <= 0);
  b.stones = b.stones.filter((st) => st.t > 0);

  switch (b.phase) {
    case 'circle': {
      b.clock += dt;
      b.angle += orbitW(b) * dt;
      placeOnOrbit(b);
      // Starts level (sin 0) so the hand-over from the rise is seamless.
      b.z = b.floorZ + FLY_HEIGHT + SOAR * Math.sin(b.clock * SOAR_RATE);
      b.stoneTimer -= dt;
      if (b.stoneTimer <= 0) {
        b.stoneTimer = stoneEvery(b.hp);
        b.stones.push({ x: s.catX, y: s.catY, groundZ: s.groundAt(s.catX, s.catY), t: STONE_FALL });
      }
      b.timer -= dt;
      if (b.timer <= 0) {
        startAim(b, ev);
        // Last phase: a second dive follows the first one.
        b.chain = b.hp === 1 ? 1 : 0;
      }
      break;
    }
    case 'aim': {
      // Brakes along the orbit and climbs (wind-up) while the target mark follows the cat; locks at the end.
      b.tx = s.catX;
      b.ty = s.catY;
      const e = b.aimTime - b.timer;
      b.angle += orbitW(b) * dt * Math.max(0, 1 - e / BRAKE_TIME);
      placeOnOrbit(b);
      b.z = b.az + WINDUP * ease(Math.min(1, e / b.aimTime));
      b.timer -= dt;
      if (b.timer <= 0) {
        b.phase = 'dive';
        b.timer = DIVE_TIME;
        b.sx = b.x;
        b.sy = b.y;
        b.sz = b.z;
      }
      break;
    }
    case 'dive': {
      b.timer -= dt;
      const t = 1 - Math.max(0, b.timer) / DIVE_TIME;
      const k = ease(t);
      b.x = b.sx + (b.tx - b.sx) * k;
      b.y = b.sy + (b.ty - b.sy) * k;
      const ground = s.groundAt(b.tx, b.ty);
      // Tips over slowly, then drops fast: the height falls with t², the ground track eases.
      b.z = b.sz + (ground - b.sz) * t * t;
      if (b.timer <= 0) {
        b.z = ground;
        ev.slammed = true;
        if (b.chain > 0) {
          // Straight back up for the next dive: no daze in between.
          b.chain--;
          startRise(b, 'aim');
        } else {
          b.phase = 'dazed';
          b.timer = dazedTime(b.hp);
        }
      }
      break;
    }
    case 'dazed':
      b.timer -= dt;
      if (b.timer <= 0) startRise(b);
      break;
    case 'rise': {
      b.timer -= dt;
      const t = 1 - Math.max(0, b.timer) / RISE_TIME;
      const k = ease(t);
      // Back up onto the orbit, at the angle nearest to where it stands; climbs steeply first.
      const r = orbitR(b, b.angle);
      const ex = b.cx + Math.cos(b.angle) * r;
      const ey = b.cy + Math.sin(b.angle) * r;
      b.x = b.sx + (ex - b.sx) * k;
      b.y = b.sy + (ey - b.sy) * k;
      b.z = b.sz + (b.floorZ + FLY_HEIGHT - b.sz) * (1 - (1 - t) * (1 - t));
      if (b.timer <= 0) {
        if (b.afterRise === 'aim') startAim(b, ev, CHAIN_AIM_TIME);
        else {
          b.phase = 'circle';
          b.timer = circleTime(b.hp);
          b.stoneTimer = stoneEvery(b.hp);
          b.clock = 0;
        }
      }
      break;
    }
    case 'down':
      b.timer = Math.max(0, b.timer - dt);
      b.stones = [];
      break;
  }
  return ev;
}

function startAim(b: Boss, ev: BossEvents, time = AIM_TIME): void {
  b.phase = 'aim';
  b.timer = time;
  b.aimTime = time;
  b.az = b.z;
  ev.aimed = true;
}

function startRise(b: Boss, then: 'circle' | 'aim' = 'circle'): void {
  b.afterRise = then;
  b.phase = 'rise';
  b.timer = RISE_TIME;
  b.sx = b.x;
  b.sy = b.y;
  b.sz = b.z;
  b.angle = Math.atan2(b.y - b.cy, b.x - b.cx);
}

/** Only a dazed seagull can be hit. */
export const bossVulnerable = (b: Boss) => b.phase === 'dazed';

/** A scratch landed: one hp less, then it flees upwards (or goes down for good). Returns true if defeated. */
export function hitBoss(b: Boss): boolean {
  if (!bossVulnerable(b)) return false;
  b.hp--;
  if (b.hp <= 0) {
    b.phase = 'down';
    b.timer = 1;
    b.stones = [];
    return true;
  }
  startRise(b);
  return false;
}

/** Touching the boss hurts while it is low enough (diving, or just landed / taking off); never while dazed or down. */
export function bossHurts(b: Boss, catX: number, catY: number, catZ: number): boolean {
  if (b.phase === 'dazed' || b.phase === 'down' || b.phase === 'circle' || b.phase === 'aim') return false;
  return Math.hypot(b.x - catX, b.y - catY) < BOSS_RADIUS + 0.22 && Math.abs(b.z - catZ) < 0.8;
}

/** A landed stone hurts a cat standing within its radius. */
export const stoneHits = (st: Stone, catX: number, catY: number, catZ: number) =>
  Math.hypot(st.x - catX, st.y - catY) < STONE_RADIUS && catZ - st.groundZ < 0.7;
