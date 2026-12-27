import { WATER_Z } from '../../config';
import type { Edge } from '../waterArt';

/** Neighbour across each edge of a tile top, as a view offset. */
export const EDGE_OFFSET: Record<Edge, readonly [number, number]> = { br: [0, -1], fr: [1, 0], fl: [0, 1], bl: [-1, 0] };

export type InkOverlay =
  | { kind: 'rim' | 'ao'; edge: Edge }
  /** Vertical line starting (x, y) px from the top corner of the tile, `drop` blocks long. */
  | { kind: 'wall'; x: number; y: number; drop: number };

/**
 * Ink lines around a column of height `h`: along ledges, at the foot of higher walls, and down the
 * ends of its visible walls. `at(dx, dy)` is the height of the neighbour at that view offset. A
 * wall that goes on in the next cell gets no line there, so long walls read as one shape.
 */
export function inkOverlays(h: number, at: (dx: number, dy: number) => number): InkOverlay[] {
  const out: InkOverlay[] = [];
  for (const edge of ['br', 'fr', 'fl', 'bl'] as const) {
    const n = at(...EDGE_OFFSET[edge]);
    if (n !== h) out.push({ kind: n < h ? 'rim' : 'ao', edge });
  }
  const left = at(0, 1);
  const right = at(1, 0);
  const drop = (n: number) => h - Math.max(n, WATER_Z);
  if (left < h && !(at(-1, 0) === h && at(-1, 1) === left)) out.push({ kind: 'wall', x: -32, y: 16, drop: drop(left) });
  if (right < h && !(at(0, -1) === h && at(1, -1) === right)) out.push({ kind: 'wall', x: 32, y: 16, drop: drop(right) });
  if (left < h && right < h) out.push({ kind: 'wall', x: 0, y: 32, drop: drop(Math.max(left, right)) });
  return out;
}
