/**
 * Depth keys for isometric sorting. Higher = drawn later (in front).
 * Primary key: diagonal index (x + y), so cells nearer the viewer draw later.
 * Secondary key: z, so stacked blocks in the same column draw bottom-up.
 */
export const DEPTH_DIAGONAL = 1000;
export const DEPTH_Z = 10;

/** Depth of the terrain block occupying cell (cx, cy) from z to z+1. */
export function blockDepth(cx: number, cy: number, z: number): number {
  return (cx + cy) * DEPTH_DIAGONAL + z * DEPTH_Z;
}

/**
 * Depth of an entity with a square footprint of half-width r, feet at (x, y, z).
 * Uses the footprint's front cell (max x, max y): collision guarantees every cell under the
 * footprint is no taller than the feet, so the entity draws after all of them and before
 * every cell nearer the viewer. `bias` orders things sharing a spot (shadow < pickups < cat).
 */
export function entityDepth(x: number, y: number, z: number, r = 0, bias = 5): number {
  const fx = Math.floor(x + r - 1e-6);
  const fy = Math.floor(y + r - 1e-6);
  return (fx + fy) * DEPTH_DIAGONAL + z * DEPTH_Z + bias;
}
