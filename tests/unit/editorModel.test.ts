import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  addLever,
  addMovingCushion,
  addWind,
  setTide,
  eraseAt,
  fishCount,
  newLevel,
  normalize,
  resize,
  setHeight,
  toggle,
  toggleLeverCell,
  toJSON,
} from '../../src/editor/model';
import { parseLevel } from '../../src/level/loader';
import type { LevelData } from '../../src/level/schema';

describe('level editor model', () => {
  it('a new level is valid as is', () => {
    expect(() => parseLevel(toJSON(newLevel()))).not.toThrow();
  });

  it('round-trips every shipped level unchanged', () => {
    for (let n = 1; n <= 18; n++) {
      const raw = JSON.parse(readFileSync(`public/levels/level${n}.json`, 'utf8')) as LevelData;
      expect(parseLevel(toJSON(normalize(raw)))).toEqual(parseLevel(raw));
    }
  });

  it('toggles point entities, with z over water', () => {
    const l = newLevel(6, 6);
    toggle(l, 'fish', 2, 2);
    toggle(l, 'fish', 0, 0, 2); // water cell
    expect(l.fish).toEqual([{ x: 2, y: 2 }, { x: 0, y: 0, z: 2 }]);
    toggle(l, 'fish', 2, 2);
    expect(l.fish).toEqual([{ x: 0, y: 0, z: 2 }]);
    toggle(l, 'crate', 3, 3);
    toggle(l, 'crateFish', 3, 3); // swaps the crate for one with a fish
    expect(l.breakables).toEqual([{ x: 3, y: 3, contains: 'fish' }]);
    expect(fishCount(l)).toBe(2);
    toggle(l, 'spikes', 1, 1);
    toggle(l, 'mud', 1, 1);
    expect(l.hazards).toEqual([{ x: 1, y: 1, type: 'water' }]);
  });

  it('clamps heights to 0..9', () => {
    const l = newLevel(4, 4);
    setHeight(l, 1, 1, 12);
    setHeight(l, 2, 2, -3);
    expect(l.heights[1]![1]).toBe(9);
    expect(l.heights[2]![2]).toBe(0);
  });

  it('levers: water cells become bridge, land cells gate', () => {
    const l = newLevel(6, 6);
    const i = addLever(l, 2, 2);
    expect(addLever(l, 0, 0)).toBe(-1); // not on water
    toggleLeverCell(l, i, 0, 3);
    toggleLeverCell(l, i, 3, 3);
    expect(l.switches[i]).toEqual({ x: 2, y: 2, bridge: [[0, 3]], gate: [[3, 3]] });
    toggleLeverCell(l, i, 3, 3);
    expect(l.switches[i]!.gate).toEqual([]);
  });

  it('resizing drops what falls outside', () => {
    const l = newLevel(10, 10);
    toggle(l, 'fish', 8, 8);
    l.enemies.push({ type: 'rana', path: [[1, 1], [8, 1]], speed: 1 });
    addWind(l, 2, 2, 8, 3, [1, 0], 2, 1, 1);
    resize(l, 6, 6);
    expect(l.heights.length).toBe(6);
    expect(l.heights[0]!.length).toBe(6);
    expect(l.fish).toEqual([]);
    expect(l.enemies).toEqual([]);
    expect(l.winds[0]).toMatchObject({ x: 2, w: 4 });
    expect(l.exit.x).toBeLessThan(6);
  });

  it('the eraser removes everything on a cell', () => {
    const l = newLevel(8, 8);
    toggle(l, 'fish', 3, 3);
    toggle(l, 'cushion', 3, 3);
    l.enemies.push({ type: 'granchio', path: [[1, 3], [5, 3]], speed: 1 });
    addWind(l, 2, 2, 4, 4, [0, 1], 2, 1, 0);
    eraseAt(l, 3, 3);
    expect(l.fish).toEqual([]);
    expect(l.cushions).toEqual([]);
    expect(l.enemies).toEqual([]);
    expect(l.winds).toEqual([]);
  });

  it('leaves empty lists and default tiles out of the file', () => {
    const j = toJSON(newLevel(4, 4)) as unknown as Record<string, unknown>;
    expect(j.fish).toBeUndefined();
    expect(j.tiles).toBeUndefined();
  });

  it('world 2 tools: timed plates, moving mushrooms, updrafts, tide', () => {
    const l = newLevel(10, 8);
    const p = addLever(l, 2, 2, 'plates', 6);
    toggleLeverCell(l, p, 0, 3, 'plates'); // water → bridge
    expect(l.plates).toEqual([{ x: 2, y: 2, bridge: [[0, 3]], gate: [], time: 6 }]);
    expect(l.switches).toEqual([]);
    addMovingCushion(l, [[1, 1], [4, 1]], 1.2);
    addWind(l, 3, 3, 4, 4, [1, 0], 2, 2, 1, 5);
    expect(l.winds[0]).toMatchObject({ x: 3, y: 3, w: 2, d: 2, dx: 0, dy: 0, up: 5 });
    setTide(l, { dry: 4, wet: 2 });
    const parsed = parseLevel(toJSON(l));
    expect(parsed.plates).toHaveLength(1);
    expect(parsed.movingCushions).toHaveLength(1);
    expect(parsed.tide).toEqual({ dry: 4, wet: 2 });
    setTide(l, null);
    eraseAt(l, 2, 2);
    eraseAt(l, 3, 1);
    expect(l.plates).toEqual([]);
    expect(l.movingCushions).toEqual([]);
    expect(toJSON(l).tide).toBeUndefined();
  });
});
