import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { heightAt, LevelError, parseLevel } from '../../src/level/loader';

const minimal = () => ({
  name: 'test',
  heights: [
    [1, 1, 2],
    [1, 0, 1],
  ],
  spawn: { x: 0, y: 0 },
  exit: { x: 2, y: 1, requires: 1 },
  fish: [{ x: 2, y: 0 }],
});

const problemsOf = (raw: unknown): string[] => {
  try {
    parseLevel(raw);
  } catch (e) {
    if (e instanceof LevelError) return e.problems;
    throw e;
  }
  return [];
};

describe('parseLevel', () => {
  it('parses a minimal level and fills defaults', () => {
    const l = parseLevel(minimal());
    expect(l.width).toBe(3);
    expect(l.depth).toBe(2);
    expect(l.checkpoints).toEqual([]);
    expect(l.enemies).toEqual([]);
    expect(l.materials[0]).toEqual(['prato', 'prato', 'roccia']);
  });

  it('reads heights as heights[y][x]', () => {
    const l = parseLevel(minimal());
    expect(heightAt(l, 2, 0)).toBe(2);
    expect(heightAt(l, 1, 1)).toBe(0);
    expect(heightAt(l, 9, 9)).toBe(0);
  });

  it('applies tile materials, keeping defaults for null', () => {
    const l = parseLevel({ ...minimal(), tiles: [[null, 'fiorito', null], [null, null, 'muschio']] });
    expect(l.materials[0]![1]).toBe('fiorito');
    expect(l.materials[1]![2]).toBe('muschio');
    expect(l.materials[1]![0]).toBe('prato');
  });

  it('rejects ragged heights', () => {
    expect(problemsOf({ ...minimal(), heights: [[1, 1], [1]] })).toContainEqual(
      expect.stringContaining('heights[1]: has 1 cells, expected 2'),
    );
  });

  it('rejects negative or fractional heights', () => {
    const p = problemsOf({ ...minimal(), heights: [[1, -1, 1.5], [1, 1, 1]] });
    expect(p.some((s) => s.startsWith('heights[0][1]'))).toBe(true);
    expect(p.some((s) => s.startsWith('heights[0][2]'))).toBe(true);
  });

  it('rejects spawn over void or out of bounds', () => {
    expect(problemsOf({ ...minimal(), spawn: { x: 1, y: 1 } })).toContainEqual(expect.stringContaining('over void'));
    expect(problemsOf({ ...minimal(), spawn: { x: 5, y: 0 } })).toContainEqual(expect.stringContaining('outside'));
  });

  it('rejects an exit needing more fish than exist (breakable fish count)', () => {
    expect(problemsOf({ ...minimal(), exit: { x: 2, y: 1, requires: 2 } })).toContainEqual(
      expect.stringContaining('only has 1'),
    );
    expect(
      problemsOf({ ...minimal(), exit: { x: 2, y: 1, requires: 2 }, breakables: [{ x: 0, y: 1, contains: 'fish' }] }),
    ).toEqual([]);
  });

  it('rejects unknown materials and bad entities, reporting all problems at once', () => {
    const p = problemsOf({
      ...minimal(),
      tiles: [['lava', null, null], [null, null, null]],
      hazards: [{ type: 'fire', x: 0, y: 0 }],
      enemies: [{ type: 'roomba', path: [[0, 0]], speed: 1 }],
      platforms: [{ w: 0, d: 1, z: 1, path: [[0, 0], [2, 0]], speed: 1 }],
    });
    expect(p).toEqual(
      expect.arrayContaining([
        expect.stringContaining('unknown material "lava"'),
        expect.stringContaining('hazards[0].type'),
        expect.stringContaining('enemies[0].path'),
        expect.stringContaining('platforms[0].w'),
      ]),
    );
  });

  it('reads the old indoor material names as outdoor ones', () => {
    const l = parseLevel({ ...minimal(), tiles: [['floor', 'carpet', 'shelf'], ['wood', null, 'tile']] });
    expect(l.materials).toEqual([['prato', 'fiorito', 'roccia'], ['assi', 'prato', 'ciottoli']]);
  });

  it('reads enemy types, accepting the old "roomba" as a crab', () => {
    const enemies = (type: string) => parseLevel({ ...minimal(), enemies: [{ type, path: [[0, 0], [1, 0]], speed: 1 }] }).enemies;
    expect(enemies('riccio')[0]!.type).toBe('riccio');
    expect(enemies('roomba')[0]!.type).toBe('granchio');
    expect(problemsOf({ ...minimal(), enemies: [{ type: 'drago', path: [[0, 0], [1, 0]], speed: 1 }] })).toContainEqual(
      expect.stringContaining('enemies[0].type'),
    );
  });

  it('requires explicit z for fish over void', () => {
    expect(problemsOf({ ...minimal(), fish: [{ x: 1, y: 1 }], exit: { x: 2, y: 1, requires: 0 } })).toContainEqual(
      expect.stringContaining('explicit z'),
    );
    expect(problemsOf({ ...minimal(), fish: [{ x: 1, y: 1, z: 2 }] })).toEqual([]);
  });
});

describe('shipped levels', () => {
  const dir = join(__dirname, '../../public/levels');
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json'))) {
    it(`${file} is valid`, () => {
      expect(() => parseLevel(JSON.parse(readFileSync(join(dir, file), 'utf8')))).not.toThrow();
    });
  }
});
