import { describe, expect, it } from 'vitest';
import { box } from '../../src/core/aabb';
import { makeBody, moveBody } from '../../src/core/physics';
import { CollisionWorld, makeSolid } from '../../src/core/world';

const DT = 1 / 120;
const flat = (h = 1, n = 6) => new CollisionWorld(Array.from({ length: n }, () => Array(n).fill(h)));

/** Steps a body with gravity for `seconds`. */
function simulate(world: CollisionWorld, b: ReturnType<typeof makeBody>, seconds: number) {
  for (let t = 0; t < seconds; t += DT) {
    b.vz -= 30 * DT;
    moveBody(b, DT, world);
  }
}

describe('moveBody', () => {
  it('lands on the terrain surface and reports grounded', () => {
    const w = flat(2);
    const b = makeBody(2.5, 2.5, 4, 0.2, 0.6);
    simulate(w, b, 1);
    expect(b.z).toBeCloseTo(2);
    expect(b.grounded).toBe(true);
    expect(b.ground).toBeNull();
  });

  it('is stopped by a taller column', () => {
    const w = flat(1);
    w.heights[2]![3] = 2; // wall at cell (3,2)
    const b = makeBody(2.5, 2.5, 1, 0.2, 0.6);
    b.vx = 3;
    simulate(w, b, 1);
    expect(b.x).toBeCloseTo(3 - 0.2);
    expect(b.vx).toBe(0);
  });

  it('slides along a wall on the free axis', () => {
    const w = flat(1);
    for (let y = 0; y < 6; y++) w.heights[y]![3] = 3;
    const b = makeBody(2.5, 1.5, 1, 0.2, 0.6);
    b.vx = 2;
    b.vy = 2;
    simulate(w, b, 0.5);
    expect(b.x).toBeCloseTo(2.8);
    expect(b.y).toBeGreaterThan(2.4);
  });

  it('walks off a ledge and falls into the void', () => {
    const w = flat(1);
    w.heights[2]![3] = 0;
    w.heights[2]![4] = 0;
    const b = makeBody(2.5, 2.5, 1, 0.2, 0.6);
    b.vx = 3;
    simulate(w, b, 1.5);
    expect(b.z).toBeLessThan(0);
  });

  it('walks across a step of equal height without catching', () => {
    const w = flat(1);
    const b = makeBody(0.5, 0.5, 1, 0.2, 0.6);
    b.vx = 3;
    simulate(w, b, 1);
    expect(b.x).toBeGreaterThan(3);
    expect(b.z).toBeCloseTo(1);
  });

  it('bumps its head on a solid above', () => {
    const w = flat(1);
    w.addSolid(makeSolid(box(2, 2, 2, 3, 3, 2.5)));
    const b = makeBody(2.5, 2.5, 1, 0.2, 0.6);
    b.vz = 10;
    b.vz -= 30 * DT;
    moveBody(b, DT, w);
    for (let i = 0; i < 30; i++) {
      b.vz -= 30 * DT;
      moveBody(b, DT, w);
    }
    expect(b.z + b.h).toBeLessThanOrEqual(2 + 1e-6);
  });

  it('stands on a solid and is carried when it moves', () => {
    const w = flat(0);
    const p = w.addSolid(makeSolid(box(2, 2, 1.75, 3, 3, 2)));
    const b = makeBody(2.5, 2.5, 2.5, 0.2, 0.6);
    simulate(w, b, 0.5);
    expect(b.z).toBeCloseTo(2);
    expect(b.ground).toBe(p);
    // Platform moves +x and up for a few steps; body rides along.
    for (let i = 0; i < 10; i++) {
      p.dx = 0.02;
      p.dz = 0.01;
      p.box = { ...p.box, minX: p.box.minX + 0.02, maxX: p.box.maxX + 0.02, minZ: p.box.minZ + 0.01, maxZ: p.box.maxZ + 0.01 };
      b.vz -= 30 * DT;
      moveBody(b, DT, w);
    }
    expect(b.x).toBeCloseTo(2.5 + 0.2, 1);
    expect(b.z).toBeCloseTo(2.1, 2);
    expect(b.ground).toBe(p);
  });

  it('does not snap out of a solid it already overlaps', () => {
    const w = flat(0);
    w.addSolid(makeSolid(box(2, 2, 0, 3, 3, 1)));
    const b = makeBody(2.5, 2.5, 0.5, 0.2, 0.6);
    b.vx = 1;
    moveBody(b, DT, w);
    expect(b.x).toBeGreaterThan(2.5);
  });
});

describe('CollisionWorld.surfaceBelow', () => {
  it('finds terrain or solid tops below z, null over void', () => {
    const w = flat(1);
    w.heights[0]![0] = 0;
    w.addSolid(makeSolid(box(3, 3, 1.5, 4, 4, 2)));
    expect(w.surfaceBelow(1.5, 1.5, 5)).toBe(1);
    expect(w.surfaceBelow(3.5, 3.5, 5)).toBe(2);
    expect(w.surfaceBelow(3.5, 3.5, 1.9)).toBe(1);
    expect(w.surfaceBelow(0.5, 0.5, 5)).toBeNull();
  });
});

describe('CollisionWorld.surfaceBelow with a footprint', () => {
  it('uses the highest surface under any part of the footprint', () => {
    const w = new CollisionWorld([
      [1, 1],
      [3, 1],
    ]);
    // Centre over (1,0) h=1, footprint reaches (0,1) h=3? no: x-r = 0.8 <1 → reaches column x=0, y+r → row 1.
    expect(w.surfaceBelow(1.1, 0.9, 5, 0.22)).toBe(3);
    expect(w.surfaceBelow(1.1, 0.9, 5, 0)).toBe(1);
  });
});
