import { describe, expect, it } from 'vitest';
import { generateDaily, todayKey } from '../../src/core/daily';
import { reachableFrom, reaches } from '../../src/level/graph';
import { parseLevel } from '../../src/level/loader';

describe('daily challenge', () => {
  it('is the same level for everyone on a date, and changes the next day', () => {
    expect(generateDaily('2026-12-12')).toEqual(generateDaily('2026-12-12'));
    expect(generateDaily('2026-12-13')).not.toEqual(generateDaily('2026-12-12'));
  });

  it('a whole year of daily levels: valid, beatable, all fish reachable, with a par', () => {
    const start = new Date(2026, 0, 1);
    for (let d = 0; d < 365; d++) {
      const date = todayKey(new Date(start.getTime() + d * 86400000));
      const raw = generateDaily(date);
      const lv = parseLevel(raw);
      const r = reachableFrom(lv, lv.spawn.x, lv.spawn.y);
      expect(reaches(r, lv.exit.x, lv.exit.y), date).toBe(true);
      for (const f of lv.fish) expect(reaches(r, f.x, f.y), `${date} fish ${f.x},${f.y}`).toBe(true);
      expect(lv.par, date).toBeGreaterThan(0);
      expect(lv.width * lv.depth, date).toBeLessThan(2000);
    }
  }, 60_000); // 365 levels generated and checked

  it('formats dates as YYYY-MM-DD', () => {
    expect(todayKey(new Date(2026, 1, 3))).toBe('2026-02-03');
  });
});
