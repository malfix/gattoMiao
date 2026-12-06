import { TILE_H, TILE_W, TILE_Z } from '../config';

export interface ScreenPoint {
  x: number;
  y: number;
}

/**
 * Projects a world point (tile units) to screen px.
 * World origin (0,0,0) maps to screen (0,0): the top corner of cell (0,0) at ground level.
 * +x goes down-right on screen, +y goes down-left, +z goes up.
 */
export function worldToScreen(x: number, y: number, z = 0): ScreenPoint {
  return {
    x: (x - y) * (TILE_W / 2),
    y: (x + y) * (TILE_H / 2) - z * TILE_Z,
  };
}

/** Inverse of worldToScreen on the plane at height z. */
export function screenToWorld(sx: number, sy: number, z = 0): { x: number; y: number } {
  const a = sx / (TILE_W / 2); // x - y
  const b = (sy + z * TILE_Z) / (TILE_H / 2); // x + y
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/**
 * Maps a screen-relative input vector (right = +ix, down = +iy) to a world direction.
 * Rotates by 45° so that diagonal inputs follow tile edges:
 * right → (+x,-y), up → (-x,-y), up-right → (0,-y).
 * Length is preserved (unit input → unit world vector).
 */
export function inputToWorld(ix: number, iy: number): { x: number; y: number } {
  const s = Math.SQRT1_2;
  return { x: (ix + iy) * s, y: (iy - ix) * s };
}

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Screen-space bounding box of a heightmap rendered with worldToScreen.
 * heights[y][x]; columns rise from z=0 to z=h.
 */
export function heightmapScreenBounds(heights: number[][]): ScreenRect {
  const depth = heights.length;
  const width = heights[0]?.length ?? 0;
  const minX = worldToScreen(0, depth).x;
  const maxX = worldToScreen(width, 0).x;
  let minY = 0;
  heights.forEach((row, y) =>
    row.forEach((h, x) => {
      minY = Math.min(minY, worldToScreen(x, y, h).y);
    }),
  );
  const maxY = worldToScreen(width, depth).y;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
