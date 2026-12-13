import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/config';
import { box } from '../../src/core/aabb';
import { makeCat, NO_INPUT, updateCat, type CatInput } from '../../src/core/cat';
import { hitBrain, isHarmless, makeBrain, RIVAL, stepBrain } from '../../src/core/enemyAI';
import { CollisionWorld, makeSolid } from '../../src/core/world';

const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });

describe('tightrope', () => {
  // Two rooftops (h3) at x 0..1 and 8..9, void in between, a rope along row 2 at z 3.
  const heights = Array.from({ length: 5 }, () => Array.from({ length: 10 }, (_, x) => (x <= 1 || x >= 8 ? 3 : 0)));
  const rope = () => {
    const w = new CollisionWorld(heights);
    w.addSolid(makeSolid(box(1.5, 2.5 - 0.14, 2.92, 8.5, 2.5 + 0.14, 3)));
    return w;
  };
  it('carries a cat walking along it to the other roof', () => {
    const w = rope();
    const c = makeCat(1.5, 2.5, 3);
    for (let i = 0; i < 400 && c.body.x < 8.6; i++) updateCat(c, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }), STEP, w); // world +x
    expect(c.body.x).toBeGreaterThan(8);
    expect(c.body.z).toBeCloseTo(3, 2);
  });
  it('drops a cat that steps off sideways', () => {
    const w = rope();
    const c = makeCat(4.5, 2.5, 3);
    for (let i = 0; i < 30; i++) updateCat(c, NO_INPUT, STEP, w);
    expect(c.body.z).toBeCloseTo(3, 2); // balanced
    for (let i = 0; i < 120; i++) updateCat(c, input({ moveX: Math.SQRT1_2, moveY: -Math.SQRT1_2 }), STEP, w); // world −y
    expect(c.body.z).toBeLessThan(2);
  });
});

describe('rival cat', () => {
  const heightAt = (x: number, y: number) => (x >= 0 && y >= 0 && x < 14 && y < 8 ? 1 : 0);
  const sense = (catX: number, catY: number) => ({ catX, catY, catZ: 1, groundZ: 1, heightAt });

  it('spots the cat from further than a crab, chases fast, then tires', () => {
    const b = makeBrain('gatto', [[1, 1], [5, 1]], 1.5, 1);
    for (let t = 0; t < 0.05; t += STEP) stepBrain(b, STEP, sense(1.5, 4.5)); // 3 cells away
    expect(b.mode).toBe('spotted');
    for (let t = 0; t < RIVAL.spot + 0.2; t += STEP) stepBrain(b, STEP, sense(1.5, 4.5));
    expect(b.mode).toBe('chase');
    for (let t = 0; t < RIVAL.chaseTime + 0.05; t += STEP) stepBrain(b, STEP, sense(3.5, 4.5)); // keeps chasing until out of breath
    expect(b.mode).toBe('tired');
  });

  it('takes two scratches: the first one only stuns it (harmless meanwhile)', () => {
    const b = makeBrain('gatto', [[1, 1], [5, 1]], 1.5, 1);
    expect(hitBrain(b)).toBe(false);
    expect(isHarmless(b)).toBe(true);
    expect(hitBrain(b)).toBe(true);
    expect(hitBrain(makeBrain('granchio', [[1, 1], [5, 1]], 1, 1))).toBe(true);
  });
});
