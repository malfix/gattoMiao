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
