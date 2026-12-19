import { describe, expect, it } from 'vitest';
import { STEP } from '../../src/config';
import { box } from '../../src/core/aabb';
import { makeBoxPairs, stepBoxes } from '../../src/core/boxes';
import { makeCat, NO_INPUT, updateCat, type CatInput } from '../../src/core/cat';
import { mirrorLevel } from '../../src/core/variants';
import { CollisionWorld, makeSolid } from '../../src/core/world';
import { turnsHint } from '../../src/core/lightBridges';
import { reachableFrom, reaches, routeEstimate } from '../../src/level/graph';
import { LevelError, parseLevel } from '../../src/level/loader';
import type { LevelData } from '../../src/level/schema';

const input = (p: Partial<CatInput> = {}): CatInput => ({ ...NO_INPUT, ...p });

/** Two islands (h1) at x 0..2 and 10..12 over 12 cells of water, 3 rows deep. */
const islands = (extra: Partial<LevelData> = {}): LevelData => ({
  name: 'test',
  heights: Array.from({ length: 3 }, () => Array.from({ length: 13 }, (_, x) => (x <= 2 || x >= 10 ? 1 : 0))),
  spawn: { x: 0, y: 1 },
  exit: { x: 12, y: 1, requires: 0 },
  ...extra,
});
const bridgeCells = (): [number, number][] => [3, 4, 5, 6, 7, 8, 9].map((x) => [x, 1]);

describe('world 4 level format', () => {
  it('reads light bridges and box pairs', () => {
    const l = parseLevel(islands({ lightBridges: [{ cells: bridgeCells(), z: 1, view: 1 }], boxes: [{ a: [1, 0], b: [11, 2] }] }));
    expect(l.lightBridges[0]!.view).toBe(1);
    expect(l.boxes[0]!.b).toEqual([11, 2]);
  });

  it('rejects bridges inside the terrain, bad views and boxes over water', () => {
    expect(() => parseLevel(islands({ lightBridges: [{ cells: [[1, 1]], z: 1, view: 0 }] }))).toThrow(LevelError);
    expect(() => parseLevel(islands({ lightBridges: [{ cells: [[4, 1]], z: 1, view: 4 }] }))).toThrow(LevelError);
    expect(() => parseLevel(islands({ boxes: [{ a: [1, 1], b: [5, 1] }] }))).toThrow(LevelError);
  });

  it('accepts the owl boss', () => {
    expect(parseLevel(islands({ boss: { x: 11, y: 1, kind: 'gufo' } })).boss!.kind).toBe('gufo');
  });

  it('mirrors bridges (a clockwise turn becomes counter-clockwise) and boxes', () => {
    const m = mirrorLevel(islands({ lightBridges: [{ cells: [[3, 1]], z: 1, view: 1 }], boxes: [{ a: [0, 0], b: [12, 2] }] }));
    expect(m.lightBridges![0]).toEqual({ cells: [[9, 1]], z: 1, view: 3 });
    expect(m.boxes![0]).toEqual({ a: [12, 0], b: [0, 2] });
    expect(mirrorLevel(islands({ lightBridges: [{ cells: [[3, 1]], z: 1, view: 0 }] })).lightBridges![0]!.view).toBe(0);
  });
});

describe('light bridges', () => {
  it('make the far island reachable, and only they do', () => {
    expect(reaches(reachableFrom(parseLevel(islands()), 0, 1), 12, 1)).toBe(false);
    expect(reaches(reachableFrom(parseLevel(islands({ lightBridges: [{ cells: bridgeCells(), z: 1, view: 2 }] })), 0, 1), 12, 1)).toBe(true);
  });

  it('never chain two bridges of different views without ground in between', () => {
    // 16 cells of water (x 2..17): too wide to jump over either bridge onto the other or the shore.
    const row = (a: number, b: number): [number, number][] => Array.from({ length: b - a + 1 }, (_, i) => [a + i, 1]);
    const split = (v2: number) =>
      parseLevel({
        name: 'wide',
        heights: Array.from({ length: 3 }, () => Array.from({ length: 20 }, (_, x) => (x <= 1 || x >= 18 ? 1 : 0))),
        spawn: { x: 0, y: 1 },
        exit: { x: 19, y: 1, requires: 0 },
        lightBridges: [
          { cells: row(2, 9), z: 1, view: 1 },
          { cells: row(10, 17), z: 1, view: v2 },
        ],
      });
    expect(reaches(reachableFrom(split(1), 0, 1), 19, 1)).toBe(true);
    expect(reaches(reachableFrom(split(3), 0, 1), 19, 1)).toBe(false);
  });

  it('carry a cat walking across while lit', () => {
    const l = parseLevel(islands());
    const w = new CollisionWorld(l.heights);
    for (const [x, y] of bridgeCells()) w.addSolid(makeSolid(box(x, y, 0.85, x + 1, y + 1, 1)));
    const c = makeCat(2.5, 1.5, 1);
    for (let i = 0; i < 400 && c.body.x < 10.5; i++) updateCat(c, input({ moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }), STEP, w); // world +x
    expect(c.body.x).toBeGreaterThan(10);
    expect(c.body.z).toBeCloseTo(1, 2);
  });

  it('tell how to turn the view to light them', () => {
    expect(turnsHint(0, 0)).toBe('');
    expect(turnsHint(0, 1)).toBe('⟳');
    expect(turnsHint(0, 2)).toBe('⟳⟳');
    expect(turnsHint(0, 3)).toBe('⟲');
    expect(turnsHint(3, 0)).toBe('⟳');
  });
});

describe('cardboard boxes', () => {
  const h = (x: number) => (x <= 2 || x >= 10 ? 1 : 0);

  it('take a grounded cat from one box to the other, once until it steps away', () => {
    const pairs = makeBoxPairs([{ a: [1, 1], b: [11, 1] }], (x) => h(x));
    const trip = stepBoxes(pairs, { x: 1.5, y: 1.5, z: 1, grounded: true });
    expect(trip?.to).toEqual({ x: 11.5, y: 1.5, z: 1 });
    // Standing in the exit box does not send it back...
    expect(stepBoxes(pairs, { x: 11.5, y: 1.5, z: 1, grounded: true })).toBeNull();
    // ...until it has stepped out of it.
    expect(stepBoxes(pairs, { x: 10.2, y: 0.5, z: 1, grounded: true })).toBeNull();
    expect(stepBoxes(pairs, { x: 11.5, y: 1.5, z: 1, grounded: true })?.to).toEqual({ x: 1.5, y: 1.5, z: 1 });
  });

  it('ignore a cat in the air or on the rim', () => {
    const pairs = makeBoxPairs([{ a: [1, 1], b: [11, 1] }], (x) => h(x));
    expect(stepBoxes(pairs, { x: 1.5, y: 1.5, z: 1.4, grounded: false })).toBeNull();
    expect(stepBoxes(pairs, { x: 1.9, y: 1.5, z: 1, grounded: true })).toBeNull();
  });

  it('link islands in the reachability graph and the route time', () => {
    const l = parseLevel(islands({ boxes: [{ a: [2, 1], b: [10, 1] }] }));
    expect(reaches(reachableFrom(l, 0, 1), 12, 1)).toBe(true);
    expect(routeEstimate(l)).toBeLessThan(3);
  });
});
