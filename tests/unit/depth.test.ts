import { describe, expect, it } from 'vitest';
import { blockDepth } from '../../src/core/depth';

describe('blockDepth', () => {
  it('draws cells nearer the viewer (higher x+y) later', () => {
    expect(blockDepth(1, 1, 0)).toBeGreaterThan(blockDepth(1, 0, 0));
    expect(blockDepth(0, 2, 0)).toBeGreaterThan(blockDepth(1, 0, 0));
  });

  it('draws a column bottom-up', () => {
    expect(blockDepth(2, 2, 1)).toBeGreaterThan(blockDepth(2, 2, 0));
  });

  it('keeps a tall back column behind a short front cell', () => {
    // Column at (0,0) up to z=9 must still sit behind ground at (1,0).
    expect(blockDepth(0, 0, 9)).toBeLessThan(blockDepth(1, 0, 0));
  });
});

import { entityDepth } from '../../src/core/depth';

describe('entityDepth', () => {
  const R = 0.22;
  it('draws an entity on top of the column it stands on', () => {
    expect(entityDepth(3.05, 2.65, 1, R)).toBeGreaterThan(blockDepth(3, 2, 0));
  });

  it('draws an entity behind cells nearer the viewer, even tall ones', () => {
    expect(entityDepth(3.05, 2.65, 1, R)).toBeLessThan(blockDepth(3, 3, 0));
    expect(entityDepth(3.05, 2.65, 1, R)).toBeLessThan(blockDepth(4, 2, 0));
  });

  it('standing on a ledge with the centre past its back edge still draws over the ledge', () => {
    // Centre in cell (4,1) (floor), footprint overlaps the table at (4,2) top z=3.
    expect(entityDepth(4.46, 1.99, 3, R)).toBeGreaterThan(blockDepth(4, 2, 2));
  });

  it('draws an entity high in the air in front of lower blocks of its own cell', () => {
    expect(entityDepth(2.5, 2.5, 4.5, R)).toBeGreaterThan(blockDepth(2, 2, 3));
  });

  it('orders by bias at the same spot (shadow below cat)', () => {
    expect(entityDepth(2.5, 2.5, 1, R, 1)).toBeLessThan(entityDepth(2.5, 2.5, 1, R, 5));
  });

  it('keeps z contribution below one diagonal step for tall levels', () => {
    expect(entityDepth(0.5, 0.5, 9.9, R, 9)).toBeLessThan(blockDepth(1, 0, 0));
  });
});

import { boxDepthNear, isBehindBox } from '../../src/core/depth';

describe('boxes next to the cat', () => {
  const R = 0.22;
  const crate = { x: 5.5, y: 5.5, r: 0.35, z: 1, top: 1.7 };
  const behind = (x: number, y: number, z = 1) => isBehindBox(x, y, z, R, crate);
  it('tells behind from in front by position, not by cell', () => {
    expect(behind(5.5, 4.92)).toBe(true);
    expect(behind(5.85, 4.92)).toBe(true); // footprint reaches the next cell
    expect(behind(5.5, 6.08)).toBe(false);
    expect(behind(6.08, 5.5)).toBe(false);
  });
  it('is never behind while on top', () => expect(behind(5.4, 5.4, 1.7)).toBe(false));
  it('raises the box just over a cat behind it, and only then', () => {
    const own = entityDepth(crate.x, crate.y, crate.z, crate.r, 4);
    const at = (x: number, y: number) => {
      const d = entityDepth(x, y, 1, R);
      return { cat: d, box: boxDepthNear(own, crate, { x, y, z: 1, r: R }, d) };
    };
    const b = at(5.85, 4.92);
    expect(b.box).toBeGreaterThan(b.cat);
    expect(at(5.5, 6.08).box).toBe(own);
    expect(at(1.5, 1.5).box).toBe(own);
  });
});
