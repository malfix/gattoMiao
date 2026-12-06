import { describe, expect, it } from 'vitest';
import { CAT, STEP } from '../../src/config';
import { makeCat, NO_INPUT, updateCat, type CatInput } from '../../src/core/cat';
import { CollisionWorld } from '../../src/core/world';

const world = (h = 1, n = 10) => new CollisionWorld(Array.from({ length: n }, () => Array(n).fill(h)));
const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });

/** Runs `seconds` of simulation; `inp` may vary by step index. Returns max z reached. */
function run(cat: ReturnType<typeof makeCat>, w: CollisionWorld, seconds: number, inp: (i: number) => CatInput) {
  let maxZ = cat.body.z;
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i++) {
    updateCat(cat, inp(i), STEP, w);
    maxZ = Math.max(maxZ, cat.body.z);
  }
  return maxZ;
}

function settled(w = world()) {
  const c = makeCat(5.5, 5.5, 1);
  run(c, w, 0.1, () => NO_INPUT);
  return c;
}

describe('cat movement', () => {
  it('accelerates to run speed in the screen direction', () => {
    const w = world();
    const c = settled(w);
    run(c, w, 0.5, () => input({ moveX: 1 }));
    expect(Math.hypot(c.body.vx, c.body.vy)).toBeCloseTo(CAT.runSpeed);
    // Screen right = world (+x, -y)
    expect(c.body.vx).toBeGreaterThan(0);
    expect(c.body.vy).toBeLessThan(0);
  });

  it('is not faster on diagonals', () => {
    const w = world();
    const c = settled(w);
    run(c, w, 0.5, () => input({ moveX: 1, moveY: 1 }));
    expect(Math.hypot(c.body.vx, c.body.vy)).toBeCloseTo(CAT.runSpeed);
  });

  it('stops with friction when input is released', () => {
    const w = world();
    const c = settled(w);
    run(c, w, 0.5, () => input({ moveX: 1 }));
    run(c, w, 0.3, () => NO_INPUT);
    expect(c.body.vx).toBe(0);
    expect(c.body.vy).toBe(0);
  });
});

describe('cat jumping', () => {
  it('full jump peaks about 1.6 tiles high', () => {
    const w = world();
    const c = settled(w);
    const peak = run(c, w, 1, (i) => input({ jumpPressed: i === 0, jumpHeld: true })) - 1;
    expect(peak).toBeGreaterThan(1.4);
    expect(peak).toBeLessThan(1.8);
    expect(c.body.grounded).toBe(true);
  });

  it('releasing early gives a lower jump', () => {
    const w = world();
    const c = settled(w);
    const peak = run(c, w, 1, (i) => input({ jumpPressed: i === 0, jumpHeld: i < 6 })) - 1;
    expect(peak).toBeLessThan(0.8);
  });

  it('double jump reaches about 2.9 tiles; a third press does nothing', () => {
    const w = world();
    const c = settled(w);
    const at = (i: number, s: number) => i === Math.round(s / STEP);
    const peak =
      run(c, w, 1.5, (i) => input({ jumpPressed: at(i, 0) || at(i, 0.3) || at(i, 0.6), jumpHeld: true })) - 1;
    expect(peak).toBeGreaterThan(2.6);
    expect(peak).toBeLessThan(3.2);
  });

  it('can climb a 1-block step with a single jump while moving', () => {
    const w = world();
    for (let y = 0; y < 10; y++) w.heights[y]![7] = 2;
    const c = settled(w);
    // world +x = screen down-right
    // Move for 0.6 s (reaches the step, not the map edge), then let it settle.
    run(c, w, 1.2, (i) => input({ moveX: i < 72 ? Math.SQRT1_2 : 0, moveY: i < 72 ? Math.SQRT1_2 : 0, jumpPressed: i === 10, jumpHeld: true }));
    expect(c.body.z).toBeCloseTo(2);
    expect(c.body.x).toBeGreaterThan(7);
  });

  it('cannot climb a 2-block step with a single jump', () => {
    const w = world();
    for (let y = 0; y < 10; y++) w.heights[y]![7] = 3;
    const c = settled(w);
    run(c, w, 1.2, (i) => input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2, jumpPressed: i === 10, jumpHeld: true }));
    expect(c.body.z).toBeCloseTo(1);
    expect(c.body.x).toBeLessThan(7);
  });

  it('coyote time: can still jump just after walking off a ledge', () => {
    const w = world();
    for (let y = 0; y < 10; y++) for (let x = 6; x < 10; x++) w.heights[y]![x] = 0;
    const c = makeCat(5.5, 5.5, 1);
    run(c, w, 0.1, () => NO_INPUT);
    // Walk +x until off the ledge.
    let i = 0;
    while (c.body.grounded && i++ < 200) updateCat(c, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }), STEP, w);
    // 50 ms later, press jump: first (full) jump must fire.
    run(c, w, 0.05, () => input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }));
    const r = updateCat(c, input({ jumpPressed: true, jumpHeld: true }), STEP, w);
    expect(r.jumped).toBe(1);
  });

  it('after coyote time expires, a ledge fall only allows the air jump', () => {
    const w = world();
    for (let y = 0; y < 10; y++) for (let x = 6; x < 10; x++) w.heights[y]![x] = 0;
    const c = makeCat(5.5, 5.5, 1);
    run(c, w, 0.1, () => NO_INPUT);
    while (c.body.grounded) updateCat(c, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }), STEP, w);
    run(c, w, 0.2, () => NO_INPUT);
    expect(updateCat(c, input({ jumpPressed: true, jumpHeld: true }), STEP, w).jumped).toBe(2);
    expect(updateCat(c, input({ jumpPressed: true, jumpHeld: true }), STEP, w).jumped).toBe(0);
  });

  it('jump buffer: pressing just before landing still jumps', () => {
    const w = world();
    const c = makeCat(5.5, 5.5, 1.1); // lands ~80 ms later, inside the 100 ms buffer
    c.jumps = 2; // no air jumps left
    let jumped = 0;
    for (let i = 0; i < 60 && !jumped; i++) {
      jumped = updateCat(c, input({ jumpPressed: i === 0, jumpHeld: true }), STEP, w).jumped;
    }
    expect(jumped).toBe(1);
  });
});

import { intersects, box } from '../../src/core/aabb';
import { isDashing, scratchHitbox } from '../../src/core/cat';

describe('cat dash', () => {
  it('dashes about 2 tiles in the facing direction without input held', () => {
    const w = world(1, 12);
    const c = makeCat(2.5, 5.5, 1);
    run(c, w, 0.1, () => NO_INPUT);
    c.facingX = 1;
    c.facingY = 0;
    const x0 = c.body.x;
    run(c, w, 0.6, (i) => input({ dashPressed: i === 0 }));
    expect(c.body.x - x0).toBeGreaterThan(1.8);
    expect(c.body.x - x0).toBeLessThan(2.6);
  });

  it('suspends gravity while dashing in the air', () => {
    const w = world(0, 12);
    const c = makeCat(2.5, 5.5, 5);
    c.facingX = 1;
    c.facingY = 0;
    updateCat(c, input({ dashPressed: true }), STEP, w);
    const z0 = c.body.z;
    run(c, w, CAT.dashTime * 0.8, () => NO_INPUT);
    expect(isDashing(c)).toBe(true);
    expect(c.body.z).toBeCloseTo(z0, 1);
  });

  it('allows only one air dash until landing', () => {
    const w = world(1, 12);
    const c = makeCat(5.5, 5.5, 6);
    expect(updateCat(c, input({ dashPressed: true }), STEP, w).dashed).toBe(true);
    run(c, w, CAT.dashCooldown + 0.05, () => NO_INPUT);
    expect(c.body.grounded).toBe(false);
    expect(updateCat(c, input({ dashPressed: true }), STEP, w).dashed).toBe(false);
    run(c, w, 1.5, () => NO_INPUT);
    expect(c.body.grounded).toBe(true);
    expect(updateCat(c, input({ dashPressed: true }), STEP, w).dashed).toBe(true);
  });

  it('respects the cooldown on the ground', () => {
    const w = world();
    const c = settled(w);
    expect(updateCat(c, input({ dashPressed: true }), STEP, w).dashed).toBe(true);
    run(c, w, 0.3, () => NO_INPUT);
    expect(updateCat(c, input({ dashPressed: true }), STEP, w).dashed).toBe(false);
  });

  it('dash crosses a 2-tile gap that a plain run-off cannot', () => {
    const w = world(1, 12);
    for (let y = 0; y < 12; y++) w.heights[y]![5] = w.heights[y]![6] = 0;
    const jumpOnly = makeCat(4.6, 5.5, 1);
    const withDash = makeCat(4.6, 5.5, 1);
    const toward = { moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }; // world +x
    run(jumpOnly, w, 0.1, () => NO_INPUT);
    run(withDash, w, 0.1, () => NO_INPUT);
    // Hold the direction only until ~x=7.7 so the dash run does not continue off the map edge.
    const held = (i: number) => (i < 60 ? toward : {});
    run(jumpOnly, w, 2, (i) => input({ ...held(i), jumpPressed: i === 0, jumpHeld: i < 3 }));
    run(withDash, w, 2, (i) => input({ ...held(i), jumpPressed: i === 0, jumpHeld: i < 3, dashPressed: i === 20 }));
    expect(jumpOnly.body.z).toBeLessThan(0);
    expect(withDash.body.z).toBeCloseTo(1);
  });

  it('jumping cancels the dash', () => {
    const w = world();
    const c = settled(w);
    updateCat(c, input({ dashPressed: true }), STEP, w);
    updateCat(c, input({ jumpPressed: true, jumpHeld: true }), STEP, w);
    expect(isDashing(c)).toBe(false);
    expect(c.body.vz).toBeGreaterThan(0);
  });
});

describe('cat scratch', () => {
  it('creates a hitbox in front of the cat for a short time', () => {
    const w = world();
    const c = settled(w);
    c.facingX = 0;
    c.facingY = 1;
    expect(scratchHitbox(c)).toBeNull();
    const ev = updateCat(c, input({ scratchPressed: true }), STEP, w);
    expect(ev.scratched).toBe(true);
    const hb = scratchHitbox(c)!;
    // In front (+y), overlapping a target half a tile ahead, not one behind.
    expect(intersects(hb, box(5.3, 6.0, 1, 5.7, 6.4, 1.5))).toBe(true);
    expect(intersects(hb, box(5.3, 4.6, 1, 5.7, 5.0, 1.5))).toBe(false);
    run(c, w, CAT.scratchTime + 0.02, () => NO_INPUT);
    expect(scratchHitbox(c)).toBeNull();
  });

  it('gives each swing a new id and honours the cooldown', () => {
    const w = world();
    const c = settled(w);
    updateCat(c, input({ scratchPressed: true }), STEP, w);
    const id = c.scratchId;
    expect(updateCat(c, input({ scratchPressed: true }), STEP, w).scratched).toBe(false);
    run(c, w, CAT.scratchCooldown, () => NO_INPUT);
    updateCat(c, input({ scratchPressed: true }), STEP, w);
    expect(c.scratchId).toBe(id + 1);
  });
});

describe('cat facing', () => {
  it('keeps a diagonal facing when one key is released a frame before the other', () => {
    const w = world();
    const c = settled(w);
    const s = Math.SQRT1_2;
    run(c, w, 0.3, () => input({ moveX: s, moveY: s })); // world +x
    updateCat(c, input({ moveY: 1 }), STEP, w); // stray frame: only "down" still held
    run(c, w, 0.3, () => NO_INPUT);
    // A single stray step nudges it by a few degrees at most.
    expect(c.facingX).toBeGreaterThan(0.98);
    expect(Math.abs(c.facingY)).toBeLessThan(0.15);
  });

  it('turns on the spot from rest', () => {
    const w = world();
    const c = settled(w);
    updateCat(c, input({ moveX: -1 }), STEP, w);
    expect(c.facingX).toBeLessThan(0);
    expect(c.facingY).toBeGreaterThan(0);
  });
});

describe('ground dash', () => {
  it('stays grounded during a ground dash, so a full jump is available at its end', () => {
    const w = world(1, 12);
    const c = makeCat(2.5, 5.5, 1);
    run(c, w, 0.1, () => NO_INPUT);
    c.facingX = 1;
    c.facingY = 0;
    run(c, w, CAT.dashTime - 0.02, (i) => input({ dashPressed: i === 0 }));
    expect(c.body.grounded).toBe(true);
    expect(updateCat(c, input({ jumpPressed: true, jumpHeld: true }), STEP, w).jumped).toBe(1);
  });
});
