import { describe, expect, it } from 'vitest';
import { WATER_Z } from '../../src/config';
import { inkOverlays } from '../../src/render/cartoon/overlays';
import { GRAPHICS_STYLES, parseStyle } from '../../src/render/style';

/** Neighbour lookup in a small height map, seen from cell (cx, cy). */
const from = (map: number[][], cx: number, cy: number) => (dx: number, dy: number) => map[cy + dy]?.[cx + dx] ?? 0;
const walls = (map: number[][], cx: number, cy: number) => inkOverlays(map[cy]![cx]!, from(map, cx, cy)).filter((o) => o.kind === 'wall');

describe('graphics style', () => {
  it('falls back to classic', () => {
    expect(parseStyle(null)).toBe('classic');
    expect(parseStyle('boh')).toBe('classic');
    for (const s of GRAPHICS_STYLES) expect(parseStyle(s)).toBe(s);
  });
});

describe('inkOverlays', () => {
  it('a lone block has four ledges and three vertical lines down to the water', () => {
    const o = inkOverlays(1, from([[1]], 0, 0));
    expect(o.filter((q) => q.kind === 'rim')).toHaveLength(4);
    expect(walls([[1]], 0, 0).map((w) => w.kind === 'wall' && w.drop)).toEqual([1 - WATER_Z, 1 - WATER_Z, 1 - WATER_Z]);
  });
  it('a wall going on in the next cell has no line in between', () => {
    // Three cells along x: the left wall runs through all of them.
    expect(walls([[2, 2, 2]], 1, 0)).toEqual([]);
    expect(walls([[2, 2, 2]], 0, 0)).toHaveLength(1);
    expect(walls([[2, 2, 2]], 2, 0)).toHaveLength(2);
  });
  it('marks the foot of a higher neighbour, and nothing on flat ground', () => {
    expect(inkOverlays(1, () => 1)).toEqual([]);
    expect(inkOverlays(1, (dx, dy) => (dx === 0 && dy === -1 ? 3 : 1))).toEqual([{ kind: 'ao', edge: 'br' }]);
  });
});
