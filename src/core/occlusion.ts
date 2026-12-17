import { TILE_H, TILE_W, TILE_Z } from '../config';
import { toView, worldCell, worldToScreen } from './iso';

/**
 * Screen-space points of the cat checked for occlusion, as px above its feet
 * (roughly mid-body and head of the drawing).
 */
const SAMPLE_HEIGHTS = [10, 20];
/** Ignore columns that only clip the cat's outline sideways. */
const SIDE_MARGIN = 0.8;

/**
 * True when a terrain column drawn in front of the entity covers part of it on screen.
 * `front` is the entity's front cell view diagonal (see core/depth.ts frontDiagonal): only columns
 * on a later diagonal are drawn after it. Works in view coordinates (the view may be rotated).
 * Columns are hexagons on screen; we test whether the sample points fall below the top outline of a column (and above its base) at the same screen x.
 */
export function isOccluded(heights: number[][], x: number, y: number, z: number, front: number): boolean {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const p = worldToScreen(x, y, z);
  const v = toView(x, y);
  const depth = heights.length;
  const width = heights[0]?.length ?? 0;
  const maxH = Math.max(0, ...heights.flat());
  // A column on diagonal s can only reach up to the cat if its top is above the cat's head.
  const maxS = front + 2 * maxH + 4;
  for (let s = front + 1; s <= maxS; s++) {
    // Columns whose centre is within one half-tile of the cat's screen x: vcx - vcy ∈ (a - 1, a + 1).
    const a = v.x - v.y;
    for (let m = Math.ceil(a - 1); m <= Math.floor(a + 1); m++) {
      if ((s + m) % 2 !== 0) continue;
      const cx = (s + m) / 2;
      const cy = (s - m) / 2;
      const wc = worldCell(cx, cy);
      if (wc.x < 0 || wc.y < 0 || wc.x >= width || wc.y >= depth) continue;
      const h = heights[wc.y]![wc.x]!;
      if (h <= 0) continue;
      // Column centre on screen (top corner of the cell and the diamond centre share screen x).
      const colX = (cx - cy) * hw;
      const dx = Math.abs(p.x - colX);
      if (dx >= hw * SIDE_MARGIN) continue;
      const topY = (cx + cy) * hh - h * TILE_Z + (dx / hw) * hh;
      const baseY = (cx + cy + 2) * hh - (dx / hw) * hh;
      for (const k of SAMPLE_HEIGHTS) {
        const sy = p.y - k;
        if (sy > topY && sy < baseY) return true;
      }
    }
  }
  return false;
}
