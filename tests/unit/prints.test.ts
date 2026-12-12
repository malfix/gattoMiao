import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/config';
import { printSpots, PRINTS_PER_LEVEL } from '../../src/core/prints';
import { reachableFrom, reaches } from '../../src/level/graph';
import { parseLevel } from '../../src/level/loader';

describe('paw prints', () => {
  for (const key of LEVELS)
    it(`${key}: three reachable, free and spread-out prints, always the same`, () => {
      const lv = parseLevel(JSON.parse(readFileSync(`public/levels/${key}.json`, 'utf8')));
      const spots = printSpots(lv);
      expect(spots).toHaveLength(PRINTS_PER_LEVEL);
      expect(printSpots(lv)).toEqual(spots);
      const r = reachableFrom(lv, lv.spawn.x, lv.spawn.y);
      for (const p of spots) {
        expect(reaches(r, p.x, p.y)).toBe(true);
        expect(lv.fish.some((f) => f.x === p.x && f.y === p.y)).toBe(false);
        expect(p.x === lv.exit.x && p.y === lv.exit.y).toBe(false);
      }
      for (let i = 0; i < spots.length; i++) for (let j = i + 1; j < spots.length; j++) expect(Math.hypot(spots[i]!.x - spots[j]!.x, spots[i]!.y - spots[j]!.y)).toBeGreaterThanOrEqual(4);
    });
});
