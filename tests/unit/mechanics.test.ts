import { describe, expect, it } from 'vitest';
import { CAT, NORMAL_SURFACE, STEP, SURFACES } from '../../src/config';
import { makeCat, NO_ENV, NO_INPUT, updateCat, type CatEnv, type CatInput } from '../../src/core/cat';
import { CRUMBLE_GONE, CRUMBLE_SHAKE, gustComing, gustFactor, makeCrumble, stepCrumble, windAt } from '../../src/core/mechanics';
import { CollisionWorld } from '../../src/core/world';
import { LevelError, parseLevel } from '../../src/level/loader';
import type { WindDef } from '../../src/level/schema';

const world = (h = 1, n = 30) => new CollisionWorld(Array.from({ length: n }, () => Array(n).fill(h)));
const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });
const env = (p: Partial<CatEnv>): CatEnv => ({ ...NO_ENV, ...p });

function run(cat: ReturnType<typeof makeCat>, w: CollisionWorld, seconds: number, inp: CatInput, e: CatEnv = NO_ENV) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) updateCat(cat, inp, STEP, w, e);
}
function settled(w: CollisionWorld) {
  const c = makeCat(5.5, 15.5, 1);
  run(c, w, 0.1, NO_INPUT);
  return c;
}
const speed = (c: ReturnType<typeof makeCat>) => Math.hypot(c.body.vx, c.body.vy);

describe('crumbling planks', () => {
  it('stay while nobody stands on them, shake, fall, then come back', () => {
    const s = makeCrumble();
    expect(stepCrumble(s, 1, false, false)).toBeNull();
    expect(s.phase).toBe('solid');
    stepCrumble(s, STEP, true, false);
    expect(s.phase).toBe('shaking');
    let fell = 0;
    for (let t = 0; t < CRUMBLE_SHAKE + 0.05; t += STEP) if (stepCrumble(s, STEP, false, false) === 'fell') fell++;
    expect(fell).toBe(1);
    expect(s.phase).toBe('gone');
    for (let t = 0; t < CRUMBLE_GONE - 0.1; t += STEP) stepCrumble(s, STEP, false, false);
    expect(s.phase).toBe('gone');
    // Not back while the cat is in the way.
    for (let t = 0; t < 0.5; t += STEP) stepCrumble(s, STEP, false, true);
    expect(s.phase).toBe('gone');
    expect(stepCrumble(s, STEP, false, false)).toBe('back');
    expect(s.phase).toBe('solid');
  });
});

describe('wind', () => {
  const w: WindDef = { x: 2, y: 2, w: 3, d: 2, dx: 1, dy: 0, strength: 3, on: 2, off: 1 };

  it('blows in gusts with soft edges', () => {
    expect(gustFactor(w, 0)).toBe(0);
    expect(gustFactor(w, 0.15)).toBeCloseTo(0.5);
    expect(gustFactor(w, 1)).toBe(1);
    expect(gustFactor(w, 2.5)).toBe(0);
    expect(gustFactor(w, 4)).toBe(1); // next period
    expect(gustFactor({ on: 1, off: 0 }, 123)).toBe(1);
  });

  it('warns before a gust', () => {
    expect(gustComing(w, 2.2)).toBe(false);
    expect(gustComing(w, 2.7)).toBe(true);
  });

  it('pushes only inside its area', () => {
    expect(windAt([w], 1, 3, 3)).toEqual({ x: 3, y: 0 });
    expect(windAt([w], 1, 5.1, 3)).toEqual({ x: 0, y: 0 });
  });

  it('carries a standing cat but leaves it no momentum', () => {
    const wd = world();
    const c = settled(wd);
    const x0 = c.body.x;
    run(c, wd, 1, NO_INPUT, env({ pushX: 2 }));
    expect(c.body.x - x0).toBeCloseTo(2, 1);
    expect(c.body.vx).toBeCloseTo(0, 5);
  });

  it('slows the cat walking against it', () => {
    const wd = world();
    const c = settled(wd);
    const x0 = c.body.x;
    // Screen right+down = world +x.
    run(c, wd, 1, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }), env({ pushX: -3 }));
    expect(c.body.x - x0).toBeLessThan(CAT.runSpeed - 3 + 0.3);
    expect(c.body.x - x0).toBeGreaterThan(0.5);
  });
});

describe('surfaces', () => {
  const moveRight = input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 });

  it('mud halves the run speed', () => {
    const wd = world();
    const c = settled(wd);
    run(c, wd, 0.6, moveRight, env({ surface: SURFACES.fango! }));
    expect(speed(c)).toBeCloseTo(CAT.runSpeed * 0.5, 1);
  });

  it('ice is slow to speed up and keeps sliding when you let go', () => {
    const wd = world();
    const ice = env({ surface: SURFACES.ghiaccio! });
    const a = settled(wd);
    const b = settled(wd);
    run(a, wd, 0.2, moveRight, ice);
    run(b, wd, 0.2, moveRight);
    expect(speed(a)).toBeLessThan(speed(b) * 0.5);
    run(a, wd, 1.5, moveRight, ice);
    expect(speed(a)).toBeGreaterThan(CAT.runSpeed); // top speed a little higher
    const x0 = a.body.x;
    run(a, wd, 1, NO_INPUT, ice);
    expect(a.body.x - x0).toBeGreaterThan(2);
    // Normal ground stops within a fraction of a tile.
    const x1 = b.body.x;
    run(b, wd, 1, NO_INPUT, env({ surface: NORMAL_SURFACE }));
    expect(b.body.x - x1).toBeLessThan(0.4);
  });
});

describe('loader: new level fields', () => {
  const base = () => ({
    name: 't',
    heights: [
      [1, 1, 0, 1],
      [1, 1, 0, 1],
    ],
    spawn: { x: 0, y: 0 },
    exit: { x: 3, y: 0, requires: 0 },
  });
  const problems = (raw: unknown) => {
    try {
      parseLevel(raw);
      return [];
    } catch (e) {
      return (e as LevelError).problems;
    }
  };

  it('reads crumbles, switches and winds with defaults', () => {
    const l = parseLevel({
      ...base(),
      tiles: [
        ['ghiaccio', 'fango', null, null],
        [null, null, null, null],
      ],
      crumbles: [{ x: 2, y: 0, z: 1 }],
      switches: [{ x: 1, y: 1, bridge: [[2, 1]] }],
      winds: [{ x: 0, y: 0, w: 2, d: 2, dx: 0, dy: 2, strength: 2 }],
    });
    expect(l.materials[0]!.slice(0, 2)).toEqual(['ghiaccio', 'fango']);
    expect(l.crumbles).toEqual([{ x: 2, y: 0, z: 1 }]);
    expect(l.switches).toEqual([{ x: 1, y: 1, bridge: [[2, 1]], gate: [] }]);
    expect(l.winds[0]).toMatchObject({ dx: 0, dy: 1, on: 2, off: 0 });
  });

  it('reports bad entries', () => {
    const p = problems({
      ...base(),
      crumbles: [{ x: 2, y: 0 }],
      switches: [{ x: 0, y: 0 }, { x: 1, y: 0, gate: [[2, 0]] }],
      winds: [{ x: 0, y: 0, w: 0, d: 1, dx: 0, dy: 0, strength: -1 }],
    });
    expect(p.some((m) => m.startsWith('crumbles[0]: over void'))).toBe(true);
    expect(p.some((m) => m.startsWith('switches[0]: needs'))).toBe(true);
    expect(p.some((m) => m.startsWith('switches[1].gate'))).toBe(true);
    expect(p.some((m) => m.startsWith('winds[0].w'))).toBe(true);
    expect(p.some((m) => m.startsWith('winds[0]: dx'))).toBe(true);
    expect(p.some((m) => m.startsWith('winds[0].strength'))).toBe(true);
  });
});

describe('assist mode', () => {
  it('gives a longer coyote time after walking off a ledge', async () => {
    const { CollisionWorld: W } = await import('../../src/core/world');
    // Ledge at x = 6: walk east off it, press jump a little after leaving the ground.
    const heights = Array.from({ length: 12 }, () => Array.from({ length: 12 }, (_, x) => (x < 6 ? 1 : 0)));
    const late = (assist: boolean) => {
      const w = new W(heights);
      const c = makeCat(5.2, 5.5, 1);
      run(c, w, 0.1, NO_INPUT);
      const e = env({ assist });
      let airborne = 0;
      for (let i = 0; i < 240; i++) {
        const t = airborne * STEP;
        const jump = t > 0.16 && t < 0.16 + STEP * 1.5;
        updateCat(c, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2, jumpPressed: jump, jumpHeld: jump }), STEP, w, e);
        if (!c.body.grounded) airborne++;
        if (jump) return c.body.vz > 0 && c.jumps === 1; // a ground (coyote) jump, not the air jump
      }
      return false;
    };
    expect(late(false)).toBe(false); // 0.16 s after the edge: too late normally
    expect(late(true)).toBe(true);
  });
});

describe('idle poses', () => {
  it('sits down after a while standing still, then naps', async () => {
    const { choosePose, SIT_AFTER, SLEEP_AFTER } = await import('../../src/core/catPose');
    const base = { grounded: true, vz: 0, speed: 0, dashing: false, scratching: false, runDistance: 0, time: 1 };
    expect(choosePose({ ...base, idleTime: SIT_AFTER - 0.1 }).name).toBe('idle');
    expect(choosePose({ ...base, idleTime: SIT_AFTER + 0.1 }).name).toBe('sit');
    expect(choosePose({ ...base, idleTime: SLEEP_AFTER + 0.1 }).name).toBe('sleep');
    expect(choosePose({ ...base, idleTime: SLEEP_AFTER + 0.1, speed: 2 }).name).toBe('run');
  });
});
