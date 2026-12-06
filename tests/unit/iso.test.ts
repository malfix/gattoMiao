import { describe, expect, it } from 'vitest';
import { heightmapScreenBounds, inputToWorld, screenToWorld, worldToScreen } from '../../src/core/iso';

describe('worldToScreen', () => {
  it('maps the world origin to the screen origin', () => {
    expect(worldToScreen(0, 0, 0)).toEqual({ x: 0, y: 0 });
  });

  it('moves +x down-right and +y down-left by half a tile', () => {
    expect(worldToScreen(1, 0)).toEqual({ x: 32, y: 16 });
    expect(worldToScreen(0, 1)).toEqual({ x: -32, y: 16 });
  });

  it('moves +z straight up by TILE_Z', () => {
    expect(worldToScreen(2, 3, 1)).toEqual({ x: -32, y: 80 - 32 });
  });
});

describe('screenToWorld', () => {
  it('inverts worldToScreen on the same z plane', () => {
    for (const [x, y, z] of [[0, 0, 0], [3.5, 1.25, 0], [7, 2, 2], [0.1, 9.9, 3]] as const) {
      const s = worldToScreen(x, y, z);
      const w = screenToWorld(s.x, s.y, z);
      expect(w.x).toBeCloseTo(x);
      expect(w.y).toBeCloseTo(y);
    }
  });
});

describe('inputToWorld', () => {
  const close = (v: { x: number; y: number }, x: number, y: number) => {
    expect(v.x).toBeCloseTo(x);
    expect(v.y).toBeCloseTo(y);
  };

  it('maps screen right to the (+x,-y) diagonal, which projects horizontally', () => {
    const w = inputToWorld(1, 0);
    close(w, Math.SQRT1_2, -Math.SQRT1_2);
    expect(worldToScreen(w.x, w.y).y).toBeCloseTo(0);
  });

  it('maps screen up to (-x,-y), which projects straight up', () => {
    const w = inputToWorld(0, -1);
    close(w, -Math.SQRT1_2, -Math.SQRT1_2);
    expect(worldToScreen(w.x, w.y).x).toBeCloseTo(0);
  });

  it('maps diagonal input onto a world axis (tile edge)', () => {
    const s = Math.SQRT1_2;
    close(inputToWorld(s, -s), 0, -1); // up-right
    close(inputToWorld(s, s), 1, 0); // down-right
  });

  it('preserves vector length', () => {
    const w = inputToWorld(0.6, 0.8);
    expect(Math.hypot(w.x, w.y)).toBeCloseTo(1);
  });
});

describe('heightmapScreenBounds', () => {
  it('covers the flat footprint of the map', () => {
    expect(heightmapScreenBounds([[0, 0], [0, 0]])).toEqual({ x: -64, y: 0, width: 128, height: 64 });
  });

  it('extends upward for the tallest column', () => {
    const b = heightmapScreenBounds([[3, 0], [0, 0]]);
    expect(b.y).toBe(-96);
    expect(b.height).toBe(64 + 96);
  });
});
