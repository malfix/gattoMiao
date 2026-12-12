import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/config';
import { makeCat, NO_ENV, NO_INPUT, updateCat, type CatInput } from '../../src/core/cat';
import { TIDE_RISE, tideLevel, tideWarning, updraftAt } from '../../src/core/mechanics';
import { CollisionWorld } from '../../src/core/world';
import type { WindDef } from '../../src/level/schema';

const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });

describe('tide', () => {
  const td = { dry: 4, wet: 3 };
  it('dry, rising, flooded, falling', () => {
    expect(tideLevel(td, 1)).toBe(0);
    expect(tideLevel(td, 4 + TIDE_RISE / 2)).toBeCloseTo(0.5);
    expect(tideLevel(td, 4 + TIDE_RISE + 1)).toBe(1);
    expect(tideLevel(td, 4 + TIDE_RISE + 3 + TIDE_RISE / 2)).toBeCloseTo(0.5);
    expect(tideLevel(td, 4 + 2 * TIDE_RISE + 3 + 0.5)).toBe(0); // next cycle
  });
  it('counts down to the danger', () => {
    expect(tideWarning(td, 0)).toBeGreaterThan(4);
    expect(tideWarning(td, 4 + TIDE_RISE + 1)).toBe(0);
  });
});

describe('updraft', () => {
  // Floor h1 everywhere; a ledge of height 4 at x = 7..9; updraft over x 4..5 lifting to 4.
  const heights = Array.from({ length: 12 }, () => Array.from({ length: 12 }, (_, x) => (x >= 7 && x <= 9 ? 4 : 1)));
  const up: WindDef = { x: 4, y: 4, w: 2, d: 3, dx: 0, dy: 0, strength: 1, on: 2, off: 0, up: 4 };

  it('lifts a cat inside it up to its top, not much further', () => {
    const w = new CollisionWorld(heights);
    const c = makeCat(4.5, 5.5, 1);
    let maxZ = 0;
    for (let i = 0; i < 600; i++) {
      const b = c.body;
      updateCat(c, NO_INPUT, STEP, w, { ...NO_ENV, lift: updraftAt([up], 0, b.x, b.y, b.z) });
      maxZ = Math.max(maxZ, c.body.z);
    }
    expect(maxZ).toBeGreaterThan(4.1);
    expect(maxZ).toBeLessThan(5.2);
    expect(updraftAt([up], 0, 6.5, 5.5, 1)).toBe(0); // outside the area
  });

  it('from the top of an updraft a double jump lands on a +3 ledge 2 cells away (the level rule)', () => {
    const w = new CollisionWorld(heights);
    const c = makeCat(4.5, 5.5, 1); // west column of the updraft; the ledge is 2 cells east (x 7: one gap cell at x 6)
    for (let i = 0; i < 360 && c.body.z < 4.3; i++) updateCat(c, NO_INPUT, STEP, w, { ...NO_ENV, lift: updraftAt([up], 0, c.body.x, c.body.y, c.body.z) });
    // At the top: double jump (still unused: the updraft lifted it off the ground) and steer east
    // (screen right+down = world +x) until it lands.
    for (let i = 0; i < 240 && !(i > 10 && c.body.grounded); i++)
      updateCat(c, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2, jumpPressed: i === 0, jumpHeld: i < 30 }), STEP, w, { ...NO_ENV, lift: updraftAt([up], 0, c.body.x, c.body.y, c.body.z) });
    expect(c.body.z).toBeCloseTo(4, 1);
    expect(c.body.grounded).toBe(true);
    expect(c.body.x + c.body.r).toBeGreaterThan(7); // standing on the ledge (its footprint over x 7)
  });
});
