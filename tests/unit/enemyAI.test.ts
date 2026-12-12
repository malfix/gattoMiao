import { describe, expect, it } from 'vitest';
import {
  CHASE_GIVE_UP,
  HOG_CURL,
  HOG_WALK,
  HOG_WARN,
  HOP_HEIGHT,
  HOP_REST,
  HOP_TIME,
  isVulnerable,
  makeBrain,
  SPOT_TIME,
  stepBrain,
  type EnemyBrain,
  type EnemySense,
} from '../../src/core/enemyAI';

const DT = 1 / 120;
/** 12×6 flat island at height 1, with a raised block (h2) at x 8..9. */
const heightAt = (x: number, y: number) => (x < 0 || y < 0 || x >= 12 || y >= 6 ? 0 : x >= 8 && x <= 9 ? 2 : 1);
const far = { catX: 100, catY: 100, catZ: 1 };
const sense = (cat: { catX: number; catY: number; catZ: number }): EnemySense => ({ ...cat, groundZ: 1, heightAt });
const run = (b: EnemyBrain, seconds: number, cat = far) => {
  for (let t = 0; t < seconds; t += DT) stepBrain(b, DT, sense(cat));
};

describe('crab', () => {
  it('patrols while the cat is far away', () => {
    const b = makeBrain('granchio', [[1, 1], [5, 1]], 1.5, 1);
    run(b, 1);
    expect(b.mode).toBe('patrol');
    expect(b.x).toBeGreaterThan(1.5);
  });

  it('spots a nearby cat, pauses, then chases it', () => {
    const b = makeBrain('granchio', [[1, 1], [5, 1]], 1.5, 1);
    const cat = { catX: 1.5, catY: 3.2, catZ: 1 };
    run(b, DT * 2, cat);
    expect(b.mode).toBe('spotted');
    const y0 = b.y;
    run(b, SPOT_TIME - DT * 4, cat);
    expect(b.y).toBe(y0); // frozen during the "!"
    run(b, 0.5, cat);
    expect(b.mode).toBe('chase');
    expect(b.y).toBeGreaterThan(y0 + 0.3);
  });

  it('ignores a cat on a different level', () => {
    const b = makeBrain('granchio', [[1, 1], [5, 1]], 1.5, 1);
    run(b, 0.5, { catX: 1.5, catY: 2.5, catZ: 3 });
    expect(b.mode).toBe('patrol');
  });

  it('never steps off its ground or beyond the leash', () => {
    const b = makeBrain('granchio', [[5, 1], [7, 1]], 2, 1);
    // Cat on the raised block, then just beyond it: the crab must stop at the h2 wall.
    run(b, 3, { catX: 7.9, catY: 1.5, catZ: 1 });
    for (let t = 0; t < 3; t += DT) {
      stepBrain(b, DT, sense({ catX: 8.6, catY: 1.5, catZ: 1 }));
      expect(heightAt(Math.floor(b.x + 0.3), Math.floor(b.y))).toBe(1);
    }
    // Far down the island: the leash (path box + 1.5) holds it back.
    const c = makeBrain('granchio', [[1, 1], [3, 1]], 2, 1);
    for (let t = 0; t < 4; t += DT) {
      stepBrain(c, DT, sense({ catX: c.x, catY: Math.min(5.5, c.y + 2), catZ: 1 }));
      expect(c.y).toBeLessThanOrEqual(1.5 + 1.5 + 1e-9);
    }
  });

  it('gives up when the cat runs off and walks back to its path', () => {
    const b = makeBrain('granchio', [[1, 1], [5, 1]], 1.5, 1);
    run(b, 1, { catX: 1.5, catY: 3, catZ: 1 });
    expect(b.mode).toBe('chase');
    run(b, DT * 2, { catX: 1.5 + CHASE_GIVE_UP + 3, catY: 3, catZ: 1 });
    expect(b.mode).toBe('return');
    run(b, 4);
    expect(b.mode).toBe('patrol');
    expect(b.y).toBeCloseTo(1.5, 5);
  });
});

describe('hedgehog', () => {
  it('walks, trembles, curls up (immune), then walks again', () => {
    const b = makeBrain('riccio', [[1, 1], [8, 1]], 1, 1);
    run(b, HOG_WALK - 0.1);
    expect(b.mode).toBe('patrol');
    expect(isVulnerable(b)).toBe(true);
    run(b, 0.2);
    expect(b.mode).toBe('warn');
    const x = b.x;
    run(b, HOG_WARN);
    expect(b.mode).toBe('curl');
    expect(isVulnerable(b)).toBe(false);
    run(b, HOG_CURL - 0.3);
    expect(b.x).toBe(x); // still while warning and curled
    run(b, 0.4);
    expect(b.mode).toBe('patrol');
    expect(isVulnerable(b)).toBe(true);
  });
});

describe('frog', () => {
  it('moves only while hopping, one cell per hop, high enough mid-air to pass under', () => {
    const b = makeBrain('rana', [[1, 1], [6, 1]], 1, 1);
    expect(b.mode).toBe('rest');
    run(b, HOP_REST - 0.05);
    expect(b.x).toBe(1.5);
    run(b, 0.05 + HOP_TIME / 2);
    expect(b.mode).toBe('hop');
    expect(b.lift).toBeGreaterThan(HOP_HEIGHT * 0.95);
    expect(b.lift).toBeGreaterThan(0.6); // cat height: it can run underneath
    run(b, HOP_TIME / 2 + 0.02);
    expect(b.mode).toBe('rest');
    expect(b.lift).toBe(0);
    // Leaves after the first end dwell: the very first hop is partly spent turning on the spot,
    // later ones cover a full cell.
    const x1 = b.x;
    run(b, HOP_REST + HOP_TIME);
    expect(b.x - x1).toBeCloseTo(1, 1);
  });
});
