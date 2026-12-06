import { box, EPS, intersects, translate, union, type Box3 } from './aabb';
import type { CollisionWorld, Solid } from './world';

/** A moving body: square footprint centred on (x, y), feet at z. */
export interface Body {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Half-width of the square footprint. */
  r: number;
  h: number;
  /** Landed on something during the last step. */
  grounded: boolean;
  /** The solid stood on (null for terrain or when airborne). Bodies are carried by it. */
  ground: Solid | null;
}

export function makeBody(x: number, y: number, z: number, r: number, h: number): Body {
  return { x, y, z, vx: 0, vy: 0, vz: 0, r, h, grounded: false, ground: null };
}

export function bodyBox(b: Body): Box3 {
  return box(b.x - b.r, b.y - b.r, b.z, b.x + b.r, b.y + b.r, b.z + b.h);
}

type Axis = 'x' | 'y' | 'z';
const MIN = { x: 'minX', y: 'minY', z: 'minZ' } as const;
const MAX = { x: 'maxX', y: 'maxY', z: 'maxZ' } as const;

/**
 * Moves the body by `disp` along one axis, stopping at the first blocker.
 * A blocker only stops the body if the body was fully on the near side of it before this step
 * (using the solid's position before its own move), so bodies never snap through or out of things.
 * Returns the blocker hit, or undefined if the move was free.
 */
function sweep(b: Body, world: CollisionWorld, axis: Axis, disp: number): { solid: Solid | null } | undefined {
  if (disp === 0) return undefined;
  const old = bodyBox(b);
  const moved = translate(old, axis === 'x' ? disp : 0, axis === 'y' ? disp : 0, axis === 'z' ? disp : 0);
  const lo = MIN[axis];
  const hi = MAX[axis];
  let allowed = disp;
  let hit: { solid: Solid | null } | undefined;

  for (const c of world.query(union(old, moved))) {
    // Must overlap on the two other axes at the moved position.
    const probe = { ...moved, [lo]: c.box[lo], [hi]: c.box[hi] } as Box3;
    if (!intersects(probe, c.box)) continue;
    const s = c.solid;
    const prev = s ? translate(c.box, -s.dx, -s.dy, -s.dz) : c.box;
    if (disp > 0) {
      if (old[hi] > prev[lo] + EPS) continue; // already overlapping / beyond: ignore
      const limit = c.box[lo] - old[hi];
      if (limit < allowed) {
        allowed = Math.max(0, limit);
        hit = { solid: s };
      }
    } else {
      if (old[lo] < prev[hi] - EPS) continue;
      const limit = c.box[hi] - old[lo];
      if (limit > allowed) {
        allowed = Math.min(0, limit);
        hit = { solid: s };
      }
    }
  }
  b[axis] += allowed;
  return hit;
}

/**
 * Integrates velocity over dt with per-axis collision (x, then y, then z).
 * Gravity is NOT applied here; callers own vz. Platform carry is applied first, as its own sweep.
 */
export function moveBody(b: Body, dt: number, world: CollisionWorld): void {
  // Carry: first move along with the solid we stand on (blocked by walls/ceilings like any move).
  const g = b.ground;
  if (g && world.solids.includes(g)) {
    sweep(b, world, 'x', g.dx);
    sweep(b, world, 'y', g.dy);
    sweep(b, world, 'z', g.dz);
  }

  if (sweep(b, world, 'x', b.vx * dt)) b.vx = 0;
  if (sweep(b, world, 'y', b.vy * dt)) b.vy = 0;

  const dz = b.vz * dt;
  const hitZ = sweep(b, world, 'z', dz);
  b.grounded = false;
  b.ground = null;
  if (hitZ) {
    if (dz < 0) {
      b.grounded = true;
      b.ground = hitZ.solid;
    }
    b.vz = 0;
  }
}
