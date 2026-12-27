import { CAT, GRAVITY, MAX_FALL_SPEED, NORMAL_SURFACE, type Surface } from '../config';
import { box, type Box3 } from './aabb';
import { UPDRAFT_MAX_VZ } from './mechanics';
import { inputToWorld } from './iso';
import { makeBody, moveBody, type Body } from './physics';
import type { CollisionWorld } from './world';

/** Abstract per-step input. Move is screen-relative (right = +x, down = +y), length <= 1. */
export interface CatInput {
  moveX: number;
  moveY: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  dashPressed: boolean;
  scratchPressed: boolean;
  /** The voice: heard by the scene, the body does nothing about it. */
  meowPressed: boolean;
}

export const NO_INPUT: CatInput = {
  moveX: 0,
  moveY: 0,
  jumpPressed: false,
  jumpHeld: false,
  dashPressed: false,
  scratchPressed: false,
  meowPressed: false,
};

export interface Cat {
  body: Body;
  /** Unit world-space facing direction. */
  facingX: number;
  facingY: number;
  /** Jumps used since last grounded (0, 1 or 2). */
  jumps: number;
  coyote: number;
  jumpBuffer: number;
  /** True while rising from a jump that can still be cut short by releasing. */
  jumpCuttable: boolean;
  /** Remaining dash time; > 0 while dashing. */
  dashTimer: number;
  dashCooldown: number;
  /** The single air dash has been used since last grounded. */
  airDashUsed: boolean;
  dashX: number;
  dashY: number;
  /** Remaining active time of the current scratch; > 0 while the hitbox is live. */
  scratchTimer: number;
  scratchCooldown: number;
  /** Increments every swing, so targets can be hit once per swing. */
  scratchId: number;
  /** Height of the last surface stood on: ledge grabs reach at most LEDGE_MAX_RISE above it. */
  lastGroundZ: number;
}

export interface CatEvents {
  jumped: 0 | 1 | 2;
  dashed: boolean;
  scratched: boolean;
  /** Pulled itself up onto a ledge this step. */
  grabbed: boolean;
}

/**
 * Ledge grab: hitting a wall in the air with the feet at most LEDGE_REACH below its top, the cat
 * pulls itself up. Small enough that a single jump still cannot climb +2 (apex 1.6), and never
 * more than LEDGE_MAX_RISE above the last ground (so +3 walls and palisades stay out of reach).
 */
export const LEDGE_REACH = 0.3;
export const LEDGE_MAX_RISE = 2;

export function makeCat(x: number, y: number, z: number): Cat {
  return {
    body: makeBody(x, y, z, CAT.radius, CAT.height),
    facingX: Math.SQRT1_2,
    facingY: Math.SQRT1_2,
    jumps: 0,
    coyote: 0,
    jumpBuffer: 0,
    jumpCuttable: false,
    dashTimer: 0,
    dashCooldown: 0,
    airDashUsed: false,
    dashX: 0,
    dashY: 0,
    scratchTimer: 0,
    scratchCooldown: 0,
    scratchId: 0,
    lastGroundZ: z,
  };
}

/** Above this speed, facing tracks velocity instead of raw input. */
const FACING_MIN_SPEED = 1;
/** Downward speed during a dash: negligible drop (~0.02 tiles per dash) but detects ground. */
const DASH_GROUND_PROBE = 0.1;

export const isDashing = (cat: Cat) => cat.dashTimer > 0;

/** World-space hitbox of the active scratch, or null when not scratching. */
export function scratchHitbox(cat: Cat): Box3 | null {
  if (cat.scratchTimer <= 0) return null;
  const b = cat.body;
  const cx = b.x + cat.facingX * CAT.scratchReach;
  const cy = b.y + cat.facingY * CAT.scratchReach;
  const r = CAT.scratchHalfSize;
  return box(cx - r, cy - r, b.z, cx + r, cy + r, b.z + CAT.scratchHeight);
}

/** Puts the cat at rest at a position (respawn / teleport). */
export function placeCat(cat: Cat, x: number, y: number, z: number): void {
  Object.assign(cat.body, { x, y, z, vx: 0, vy: 0, vz: 0, grounded: false, ground: null });
  cat.jumps = 0;
  cat.coyote = 0;
  cat.jumpBuffer = 0;
  cat.jumpCuttable = false;
  cat.dashTimer = 0;
  cat.airDashUsed = false;
  cat.scratchTimer = 0;
}

/** Outside influences on one step: the ground being run on, and wind. */
export interface CatEnv {
  /** Applies while grounded. */
  surface: Surface;
  /** Wind velocity, tiles/s, added to the cat's own movement (not kept as momentum). */
  pushX: number;
  pushY: number;
  /** Assist mode: longer coyote time and jump buffer. */
  assist?: boolean;
  /** Upward acceleration of an updraft, tiles/s² (0 = none). */
  lift?: number;
  /** Feather: holding jump, the cat falls no faster than this, tiles/s. */
  glide?: number;
}
export const NO_ENV: CatEnv = { surface: NORMAL_SURFACE, pushX: 0, pushY: 0 };
/** Assist mode multiplier of the coyote time and jump buffer. */
export const ASSIST_TIMING = 2.5;

/** Advances the cat by one fixed step. Returns events that happened (for audio/fx). */
export function updateCat(cat: Cat, input: CatInput, dt: number, world: CollisionWorld, env: CatEnv = NO_ENV): CatEvents {
  const b = cat.body;
  let jumped: 0 | 1 | 2 = 0;
  let dashed = false;
  let scratched = false;

  // --- horizontal
  let ix = input.moveX;
  let iy = input.moveY;
  const len = Math.hypot(ix, iy);
  if (len > 1) {
    ix /= len;
    iy /= len;
  }
  const dir = inputToWorld(ix, iy);
  const moving = len > 0.05;
  // Facing follows velocity once moving (so a one-frame stray key on release does not snap it),
  // and follows input when (nearly) at rest so the cat can turn on the spot.
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > FACING_MIN_SPEED && !isDashing(cat)) {
    cat.facingX = b.vx / speed;
    cat.facingY = b.vy / speed;
  } else if (moving && !isDashing(cat)) {
    const l = Math.hypot(dir.x, dir.y);
    cat.facingX = dir.x / l;
    cat.facingY = dir.y / l;
  }
  // --- dash start (direction: stick if held, else facing)
  if (input.dashPressed && cat.dashCooldown <= 0 && !isDashing(cat) && (b.grounded || !cat.airDashUsed)) {
    cat.dashTimer = CAT.dashTime;
    cat.dashCooldown = CAT.dashCooldown;
    if (!b.grounded) cat.airDashUsed = true;
    cat.dashX = cat.facingX;
    cat.dashY = cat.facingY;
    dashed = true;
  }

  // --- scratch
  if (input.scratchPressed && cat.scratchCooldown <= 0) {
    cat.scratchTimer = CAT.scratchTime;
    cat.scratchCooldown = CAT.scratchCooldown;
    cat.scratchId++;
    scratched = true;
  }

  const sf = b.grounded ? env.surface : NORMAL_SURFACE;
  const accel = b.grounded ? (moving ? CAT.groundAccel * sf.accel : CAT.groundFriction * sf.friction) : moving ? CAT.airAccel : CAT.airFriction;
  // Accelerate the velocity vector towards the target as a whole, so diagonals are not faster.
  // Off a slippery surface the cat keeps its speed in the air (up to the ice run speed).
  const run = CAT.runSpeed * sf.speed;
  const tx = dir.x * run;
  const ty = dir.y * run;
  const ex = tx - b.vx;
  const ey = ty - b.vy;
  const el = Math.hypot(ex, ey);
  const step = accel * dt;
  if (isDashing(cat)) {
    b.vx = cat.dashX * CAT.dashSpeed;
    b.vy = cat.dashY * CAT.dashSpeed;
  } else if (el <= step) {
    b.vx = tx;
    b.vy = ty;
  } else {
    b.vx += (ex / el) * step;
    b.vy += (ey / el) * step;
  }

  // --- jump
  const timing = env.assist ? ASSIST_TIMING : 1;
  if (input.jumpPressed) cat.jumpBuffer = CAT.jumpBufferTime * timing;
  if (cat.jumpBuffer > 0) {
    if (b.grounded || cat.coyote > 0) {
      b.vz = CAT.jumpVelocity;
      cat.jumps = 1;
      jumped = 1;
    } else if (cat.jumps < 2) {
      b.vz = CAT.doubleJumpVelocity;
      cat.jumps = 2;
      jumped = 2;
    }
    if (jumped) {
      cat.dashTimer = 0; // jumping cancels a dash, keeping its momentum
      cat.jumpBuffer = 0;
      cat.coyote = 0;
      cat.jumpCuttable = true;
      b.grounded = false;
      b.ground = null;
    }
  }
  if (cat.jumpCuttable && !input.jumpHeld && b.vz > CAT.jumpReleaseVelocity) {
    b.vz = CAT.jumpReleaseVelocity;
    cat.jumpCuttable = false;
  }
  if (b.vz <= 0) cat.jumpCuttable = false;

  // --- gravity (suspended while dashing) + move
  // A tiny downward speed keeps probing the ground, so a ground dash stays grounded (jumpable).
  if (isDashing(cat)) b.vz = -DASH_GROUND_PROBE;
  else b.vz = Math.max(b.vz - GRAVITY * dt, -MAX_FALL_SPEED);
  if (env.glide && input.jumpHeld && b.vz < -env.glide && !isDashing(cat)) b.vz = -env.glide;
  // Updraft: lifts the cat (also off the ground) up to a top speed.
  if (env.lift && !isDashing(cat) && b.vz < UPDRAFT_MAX_VZ) {
    b.vz = Math.min(UPDRAFT_MAX_VZ, b.vz + env.lift * dt);
    if (b.vz > 0) {
      b.grounded = false;
      b.ground = null;
    }
  }
  // Wind moves the cat without becoming its momentum: added for the move, taken off after
  // (unless a wall stopped that axis).
  b.vx += env.pushX;
  b.vy += env.pushY;
  const wantX = b.vx;
  const wantY = b.vy;
  moveBody(b, dt, world);
  if (b.vx !== 0) b.vx -= env.pushX;
  if (b.vy !== 0) b.vy -= env.pushY;
  let grabbed = false;
  if (!b.grounded && !isDashing(cat)) {
    if (wantX !== 0 && b.vx === 0) grabbed = tryLedge(cat, world, Math.sign(wantX), 0);
    if (!grabbed && wantY !== 0 && b.vy === 0) grabbed = tryLedge(cat, world, 0, Math.sign(wantY));
  }

  // --- timers
  cat.jumpBuffer = Math.max(0, cat.jumpBuffer - dt);
  if (isDashing(cat)) {
    cat.dashTimer = Math.max(0, cat.dashTimer - dt);
    // Dash ended on its own: drop back to run speed instead of sliding on.
    if (cat.dashTimer === 0) {
      const sp = Math.hypot(b.vx, b.vy);
      if (sp > CAT.runSpeed) {
        b.vx *= CAT.runSpeed / sp;
        b.vy *= CAT.runSpeed / sp;
      }
    }
  }
  cat.dashCooldown = Math.max(0, cat.dashCooldown - dt);
  cat.scratchTimer = Math.max(0, cat.scratchTimer - dt);
  cat.scratchCooldown = Math.max(0, cat.scratchCooldown - dt);
  if (b.grounded) {
    cat.lastGroundZ = b.z;
    cat.airDashUsed = false;
    cat.jumps = 0;
    cat.coyote = CAT.coyoteTime * timing;
  } else {
    cat.coyote = Math.max(0, cat.coyote - dt);
    // Walked off a ledge and coyote expired: only the air jump is left.
    if (cat.jumps === 0 && cat.coyote === 0) cat.jumps = 1;
  }
  return { jumped, dashed, scratched, grabbed };
}

/** Pulls the cat up onto the terrain column it just bumped into along (sx, sy), if within reach. */
function tryLedge(cat: Cat, world: CollisionWorld, sx: number, sy: number): boolean {
  const b = cat.body;
  const cx = Math.floor(b.x + sx * (b.r + 0.05));
  const cy = Math.floor(b.y + sy * (b.r + 0.05));
  const top = world.heightAt(cx, cy);
  if (top <= b.z || top - b.z > LEDGE_REACH || top - cat.lastGroundZ > LEDGE_MAX_RISE + 1e-6) return false;
  // Just inside the ledge, with room to stand.
  const nx = sx ? (sx > 0 ? cx + b.r + 0.02 : cx + 1 - b.r - 0.02) : b.x;
  const ny = sy ? (sy > 0 ? cy + b.r + 0.02 : cy + 1 - b.r - 0.02) : b.y;
  const room = box(nx - b.r, ny - b.r, top + 1e-3, nx + b.r, ny + b.r, top + b.h);
  if (world.query(room).length) return false;
  b.x = nx;
  b.y = ny;
  b.z = top;
  b.vz = 0;
  b.grounded = true;
  b.ground = null;
  return true;
}

/** Height the double jump adds from rest: v² / 2g. */
const DOUBLE_JUMP_RISE = (CAT.doubleJumpVelocity * CAT.doubleJumpVelocity) / (2 * GRAVITY);

/**
 * The ledge in front of an airborne cat (first column, within 1.5 tiles along its facing, whose top
 * is above its feet) and whether it can still get up there: rise left in this jump, plus the
 * double jump if unused, plus the ledge grab. Null when nothing is ahead or the cat is grounded.
 */
export function ledgeAhead(cat: Cat, world: CollisionWorld): { cx: number; cy: number; top: number; reachable: boolean } | null {
  const b = cat.body;
  if (b.grounded) return null;
  for (const d of [0.5, 1, 1.5]) {
    const cx = Math.floor(b.x + cat.facingX * d);
    const cy = Math.floor(b.y + cat.facingY * d);
    if (cx === Math.floor(b.x) && cy === Math.floor(b.y)) continue;
    const top = world.heightAt(cx, cy);
    if (top <= b.z) continue;
    const rise = Math.max(0, b.vz) ** 2 / (2 * GRAVITY) + (cat.jumps < 2 ? DOUBLE_JUMP_RISE : 0);
    const grab = top - cat.lastGroundZ <= LEDGE_MAX_RISE + 1e-6 ? LEDGE_REACH : 0;
    return { cx, cy, top, reachable: top <= b.z + rise + grab };
  }
  return null;
}
