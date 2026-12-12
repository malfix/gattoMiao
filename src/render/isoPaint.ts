/**
 * Iso cube painting helpers shared by the terrain, prop and decoration art (Canvas 2D, game px):
 * a tile top is a 64 × 32 diamond with its top corner at (32, 0), a block side is 32 px tall.
 */
import { TILE_Z } from '../config';
import { poly, type Ctx, type Pt, type Rng } from './canvasKit';

/** Paints into a texture space with a seeded random source. */
export type Painter = (c: Ctx, r: Rng) => void;
export type Rgb = [number, number, number];

// ---------------------------------------------------------------- iso cube geometry
/** Top-face space (U, V ∈ 0..64) → screen px, with the top corner at (32, 0). */
export const T = (U: number, V: number): Pt => [0.5 * U - 0.5 * V + 32, 0.25 * U + 0.25 * V];
export type Face = 'L' | 'R';

export function pathTop(c: Ctx): void {
  poly(c, [[32, 0], [64, 16], [32, 32], [0, 16]]);
}
export function pathFace(c: Ctx, f: Face, hz: number): void {
  if (f === 'L') poly(c, [[0, 16], [32, 32], [32, 32 + hz], [0, 16 + hz]]);
  else poly(c, [[32, 32], [64, 16], [64, 16 + hz], [32, 32 + hz]]);
}
/** Draws `fn` in top-face space, clipped to the diamond. */
export function inTop(c: Ctx, fn: () => void): void {
  c.save();
  pathTop(c);
  c.clip();
  c.transform(0.5, 0.25, -0.5, 0.25, 32, 0);
  fn();
  c.restore();
}
/** Face space: x 0..64 along the edge (L: back → front, R: front → back), y 0..hz downwards. */
export function inFace(c: Ctx, f: Face, fn: () => void, hz = TILE_Z): void {
  c.save();
  pathFace(c, f, hz);
  c.clip();
  if (f === 'L') c.transform(0.5, 0.25, 0, 1, 0, 16);
  else c.transform(0.5, -0.25, 0, 1, 32, 32);
  fn();
  c.restore();
}
/** Light from the upper left: the left face is a little darker than the top, the right one much darker. */
export function shadeFace(c: Ctx, f: Face, hz = TILE_Z): void {
  pathFace(c, f, hz);
  c.fillStyle = f === 'L' ? 'rgba(18,22,40,0.13)' : 'rgba(18,22,40,0.36)';
  c.fill();
  const g = c.createLinearGradient(0, 16, 0, 32 + hz);
  g.addColorStop(0, 'rgba(10,12,20,0)');
  g.addColorStop(1, 'rgba(10,12,20,0.22)');
  pathFace(c, f, hz);
  c.fillStyle = g;
  c.fill();
}
export function topLight(c: Ctx): void {
  const g = c.createLinearGradient(8, 4, 56, 30);
  g.addColorStop(0, 'rgba(255,250,220,0.13)');
  g.addColorStop(1, 'rgba(20,30,40,0.08)');
  pathTop(c);
  c.fillStyle = g;
  c.fill();
}
/** Sunlit front lip of hard materials. */
export function lip(c: Ctx, a: number): void {
  c.strokeStyle = `rgba(255,252,225,${a})`;
  c.lineWidth = 1;
  c.beginPath();
  c.moveTo(0.8, 16.3);
  c.lineTo(32, 31.5);
  c.lineTo(63.2, 16.3);
  c.stroke();
}
export function wavyLine(c: Ctx, y: (u: number) => number, step = 2): void {
  c.beginPath();
  for (let u = 0; u <= 64; u += step) (u ? c.lineTo(u, y(u)) : c.moveTo(u, y(u)));
  c.stroke();
}

