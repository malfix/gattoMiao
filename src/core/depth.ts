import { toView, viewCell } from './iso';

/**
 * Depth keys for isometric sorting. Higher = drawn later (in front).
 * Primary key: diagonal index (x + y) in view coordinates (see core/iso.ts: the view may be
 * rotated), so cells nearer the viewer draw later.
 * Secondary key: z, so stacked blocks in the same column draw bottom-up.
 */
export const DEPTH_DIAGONAL = 1000;
export const DEPTH_Z = 10;

/** View diagonal (vx + vy) of world cell (cx, cy): larger = nearer the viewer. */
export function cellDiagonal(cx: number, cy: number): number {
  const v = viewCell(cx, cy);
  return v.x + v.y;
}

/** Depth of the terrain block occupying cell (cx, cy) from z to z+1. */
export function blockDepth(cx: number, cy: number, z: number): number {
  return cellDiagonal(cx, cy) * DEPTH_DIAGONAL + z * DEPTH_Z;
}

/**
 * View diagonal of the front cell (max vx, max vy) of a square footprint of half-width r
 * centred at world (x, y).
 */
export function frontDiagonal(x: number, y: number, r = 0): number {
  const v = toView(x, y);
  return Math.floor(v.x + r - 1e-6) + Math.floor(v.y + r - 1e-6);
}

/**
 * Depth of an entity with a square footprint of half-width r, feet at (x, y, z).
 * Uses the footprint's front cell (max vx, max vy): collision guarantees every cell under the
 * footprint is no taller than the feet, so the entity draws after all of them and before
 * every cell nearer the viewer. `bias` orders things sharing a spot (shadow < pickups < cat).
 */
export function entityDepth(x: number, y: number, z: number, r = 0, bias = 5): number {
  return frontDiagonal(x, y, r) * DEPTH_DIAGONAL + z * DEPTH_Z + bias;
}

/** A box standing on the ground: centre, half-width, base and top. */
export interface StandingBox {
  x: number;
  y: number;
  r: number;
  z: number;
  top: number;
}

/**
 * True when an entity of half-width r at (x, y, z) stands behind `b` as seen now. Cells are too
 * coarse for this: both can be on the same diagonal, or the entity can reach into a later one from
 * behind the box. Beyond the box on either view axis = behind; nearer on either = in front; while
 * overlapping (boxes one can walk into) the centres decide. On top of the box = never behind.
 */
export function isBehindBox(x: number, y: number, z: number, r: number, b: StandingBox): boolean {
  if (z >= b.top - 0.02) return false;
  const e = toView(x, y);
  const c = toView(b.x, b.y);
  const reach = r + b.r - 0.01;
  const dx = e.x - c.x;
  const dy = e.y - c.y;
  const far = dx <= -reach || dy <= -reach;
  const near = dx >= reach || dy >= reach;
  return far === near ? dx + dy < 0 : far;
}

/**
 * Depth of a box next to the cat: its own, unless the cat is behind it and would be drawn later;
 * then just after the cat. Only for boxes near the cat (they can touch the same cells).
 */
export function boxDepthNear(own: number, b: StandingBox, cat: { x: number; y: number; z: number; r: number }, catDepth: number): number {
  if (catDepth < own || Math.abs(cat.x - b.x) > 1.5 || Math.abs(cat.y - b.y) > 1.5) return own;
  return isBehindBox(cat.x, cat.y, cat.z, cat.r, b) ? catDepth + 0.5 : own;
}
