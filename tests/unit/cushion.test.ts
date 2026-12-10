import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/config';
import { box } from '../../src/core/aabb';
import { makeCat, NO_INPUT, updateCat, type CatInput } from '../../src/core/cat';
import { cushionBounce } from '../../src/core/cushion';
import { CollisionWorld } from '../../src/core/world';

const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });

/**
 * Corridor along -y: floor h1 everywhere, a wall of height `wallH` on rows y < 3,
 * a cushion on cell (2, 4). The cat starts on the cushion cell's centre.
 */
function setup(wallH: number) {
  const heights = Array.from({ length: 8 }, (_, y) => Array.from({ length: 5 }, () => (y < 3 ? wallH : 1)));
  const world = new CollisionWorld(heights);
  const cushion = box(2.1, 4.1, 0.8, 2.9, 4.9, 1);
  const cat = makeCat(2.5, 4.5, 1);
  return { world, cushion, cat };
}

/** Simulates: bounce, steer towards -y (screen up-left = world -y), double jump past the apex. */
function attempt(wallH: number, held: boolean): number {
  const { world, cushion, cat } = setup(wallH);
  let bounces = 0;
  let doubled = false;
  for (let i = 0; i < Math.round(3 / STEP); i++) {
    // Screen up-right, (1, -1)/√2, maps to world -y.
    const steer = bounces > 0 && cat.body.y > 2 ? { moveX: Math.SQRT1_2, moveY: -Math.SQRT1_2 } : {};
    const wantDouble = bounces > 0 && !doubled && cat.body.vz < 0.5;
    if (wantDouble) doubled = true;
    updateCat(cat, input({ ...steer, jumpHeld: held, jumpPressed: wantDouble }), STEP, world);
    if (cushionBounce(cat, [cushion], held) >= 0) bounces++;
    if (bounces > 0 && cat.body.grounded && cat.body.y < 3) break;
  }
  return cat.body.y < 3 && cat.body.grounded ? cat.body.z : -1;
}

describe('cushion', () => {
  it('bounces a cat standing on it, refunding the double jump', () => {
    const { world, cushion, cat } = setup(1);
    updateCat(cat, NO_INPUT, STEP, world);
    cat.jumps = 2;
    expect(cushionBounce(cat, [cushion], false)).toBe(0);
    expect(cat.body.vz).toBeGreaterThan(10);
    expect(cat.jumps).toBe(1);
    expect(cat.body.grounded).toBe(false);
  });

  it('ignores a cat that is not on it', () => {
    const { world, cushion, cat } = setup(1);
    cat.body.x = 0.5;
    updateCat(cat, NO_INPUT, STEP, world);
    expect(cushionBounce(cat, [cushion], true)).toBe(-1);
  });

  it('held bounce + double jump climbs a +4 ledge one cell away (level design rule)', () => {
    expect(attempt(5, true)).toBe(5);
  });

  it('a plain bounce does not reach +4: holding jump matters', () => {
    expect(attempt(5, false)).toBe(-1);
  });
});
