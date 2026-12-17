import { TILE_H, TILE_W, TILE_Z } from '../config';

export interface ScreenPoint {
  x: number;
  y: number;
}

/** Quarter turns of the view, clockwise on screen (0 = the levels' authored view). */
export type ViewRotation = 0 | 1 | 2 | 3;

/**
 * Current view rotation and the size (cells) of the level it turns. The world is rotated in the
 * ground plane before projecting, then shifted back into the positive quadrant so that cells map
 * onto cells: a level W × D shows as W × D (even turns) or D × W (odd turns) "view cells".
 * Only the game scene turns the view; everything else always sees rotation 0.
 */
const view = { rot: 0 as ViewRotation, w: 0, d: 0 };

/** Sets the view rotation (any integer, taken mod 4) for a level of `width` × `depth` cells. */
export function setViewRotation(rot: number, width: number, depth: number): void {
  view.rot = ((((rot % 4) + 4) % 4) as ViewRotation);
  view.w = width;
  view.d = depth;
}

export const getViewRotation = (): ViewRotation => view.rot;

/** World point (ground plane) → view point. */
export function toView(x: number, y: number): { x: number; y: number } {
  switch (view.rot) {
    case 1:
      return { x: view.d - y, y: x };
    case 2:
      return { x: view.w - x, y: view.d - y };
    case 3:
      return { x: y, y: view.w - x };
    default:
      return { x, y };
  }
}

/** View point → world point (inverse of toView). */
export function fromView(vx: number, vy: number): { x: number; y: number } {
  switch (view.rot) {
    case 1:
      return { x: vy, y: view.d - vx };
    case 2:
      return { x: view.w - vx, y: view.d - vy };
    case 3:
      return { x: view.w - vy, y: vx };
    default:
      return { x: vx, y: vy };
  }
}

/** World direction → view direction (no translation). */
export function vecToView(dx: number, dy: number): { x: number; y: number } {
  switch (view.rot) {
    case 1:
      return { x: -dy, y: dx };
    case 2:
      return { x: -dx, y: -dy };
    case 3:
      return { x: dy, y: -dx };
    default:
      return { x: dx, y: dy };
  }
}

/** View direction → world direction. */
export function vecFromView(dx: number, dy: number): { x: number; y: number } {
  switch (view.rot) {
    case 1:
      return { x: dy, y: -dx };
    case 2:
      return { x: -dx, y: -dy };
    case 3:
      return { x: -dy, y: dx };
    default:
      return { x: dx, y: dy };
  }
}

/** View cell holding world cell (cx, cy). */
export function viewCell(cx: number, cy: number): { x: number; y: number } {
  const v = toView(cx + 0.5, cy + 0.5);
  return { x: Math.floor(v.x), y: Math.floor(v.y) };
}

/** World cell shown at view cell (vx, vy). */
export function worldCell(vx: number, vy: number): { x: number; y: number } {
  const w = fromView(vx + 0.5, vy + 0.5);
  return { x: Math.floor(w.x), y: Math.floor(w.y) };
}

/**
 * Projects a view point (tile units) to screen px, ignoring the rotation.
 * View origin (0,0,0) maps to screen (0,0): the top corner of view cell (0,0) at ground level.
 * +x goes down-right on screen, +y goes down-left, +z goes up.
 */
export function viewToScreen(vx: number, vy: number, z = 0): ScreenPoint {
  return {
    x: (vx - vy) * (TILE_W / 2),
    y: (vx + vy) * (TILE_H / 2) - z * TILE_Z,
  };
}

/**
 * Projects a world point (tile units) to screen px through the current view rotation.
 * Unrotated, world origin (0,0,0) maps to screen (0,0) and +x goes down-right, +y down-left.
 */
export function worldToScreen(x: number, y: number, z = 0): ScreenPoint {
  const v = toView(x, y);
  return viewToScreen(v.x, v.y, z);
}

/** Inverse of worldToScreen on the plane at height z. */
export function screenToWorld(sx: number, sy: number, z = 0): { x: number; y: number } {
  const a = sx / (TILE_W / 2); // vx - vy
  const b = (sy + z * TILE_Z) / (TILE_H / 2); // vx + vy
  return fromView((a + b) / 2, (b - a) / 2);
}

/**
 * Maps a screen-relative input vector (right = +ix, down = +iy) to a world direction.
 * Rotates by 45° so that diagonal inputs follow tile edges (unrotated view:
 * right → (+x,-y), up → (-x,-y), up-right → (0,-y)), then undoes the view rotation so the
 * controls keep following the screen. Length is preserved (unit input → unit world vector).
 */
export function inputToWorld(ix: number, iy: number): { x: number; y: number } {
  const s = Math.SQRT1_2;
  return vecFromView((ix + iy) * s, (iy - ix) * s);
}

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Screen-space bounding box of a heightmap rendered with worldToScreen (current rotation).
 * heights[y][x]; columns rise from z=0 to z=h.
 */
export function heightmapScreenBounds(heights: number[][]): ScreenRect {
  const depth = heights.length;
  const width = heights[0]?.length ?? 0;
  const odd = view.rot % 2 === 1;
  const vw = odd ? depth : width;
  const vd = odd ? width : depth;
  const minX = viewToScreen(0, vd).x;
  const maxX = viewToScreen(vw, 0).x;
  let minY = 0;
  heights.forEach((row, y) =>
    row.forEach((h, x) => {
      const v = viewCell(x, y);
      minY = Math.min(minY, viewToScreen(v.x, v.y, h).y);
    }),
  );
  const maxY = viewToScreen(vw, vd).y;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * Screen position of the top corner of world cell (cx, cy)'s diamond at height z. Which world
 * corner that is depends on the view rotation, so it is found from the cell centre.
 * `size` < 1 gives the top corner of a centred, smaller square (e.g. a crate).
 */
export function cellTopCorner(cx: number, cy: number, z = 0, size = 1): ScreenPoint {
  const c = worldToScreen(cx + 0.5, cy + 0.5, z);
  return { x: c.x, y: c.y - (size * TILE_H) / 2 };
}
