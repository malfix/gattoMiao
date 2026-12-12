import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/config';
import {
  emptyProgress,
  formatTime,
  isCompleted,
  isUnlocked,
  levelStars,
  parseProgress,
  recordCompletion,
  serializeProgress,
  starCount,
  starString,
} from '../../src/core/progress';
import { newRun } from '../../src/core/rules';

const L = ['level1', 'level2', 'level3'] as const;

describe('progress', () => {
  it('starts with only the first level unlocked', () => {
    const p = emptyProgress();
    expect(L.map((k) => isUnlocked(p, L, k))).toEqual([true, false, false]);
    expect(isUnlocked(p, L, 'nope')).toBe(false);
  });

  it('completing a level unlocks the next one only', () => {
    const { progress, firstClear } = recordCompletion(emptyProgress(), 'level1', { fish: 3, time: 42 });
    expect(firstClear).toBe(true);
    expect(isCompleted(progress, 'level1')).toBe(true);
    expect(L.map((k) => isUnlocked(progress, L, k))).toEqual([true, true, false]);
  });

  it('keeps the best fish and the best time independently', () => {
    let p = recordCompletion(emptyProgress(), 'level1', { fish: 3, time: 40 }).progress;
    const slowerMoreFish = recordCompletion(p, 'level1', { fish: 5, time: 60 });
    expect(slowerMoreFish).toMatchObject({ firstClear: false, newBestFish: true, newBestTime: false });
    p = slowerMoreFish.progress;
    const fasterFewerFish = recordCompletion(p, 'level1', { fish: 3, time: 30.5 });
    expect(fasterFewerFish).toMatchObject({ newBestFish: false, newBestTime: true });
    expect(fasterFewerFish.progress.levels.level1).toEqual({ bestFish: 5, bestTime: 30.5, noHit: true, bell: false });
  });

  it('does not report records on the first clear or on a tie', () => {
    const first = recordCompletion(emptyProgress(), 'level1', { fish: 3, time: 40 });
    expect(first).toMatchObject({ newBestFish: false, newBestTime: false });
    const tie = recordCompletion(first.progress, 'level1', { fish: 3, time: 40 });
    expect(tie).toMatchObject({ newBestFish: false, newBestTime: false });
  });

  it('does not mutate its input', () => {
    const p = emptyProgress();
    recordCompletion(p, 'level1', { fish: 1, time: 1 });
    expect(p).toEqual(emptyProgress());
  });

  it('round-trips through storage', () => {
    const p = recordCompletion(recordCompletion(emptyProgress(), 'level1', { fish: 4, time: 12.3 }).progress, 'level2', {
      fish: 2,
      time: 99,
    }).progress;
    expect(parseProgress(serializeProgress(p))).toEqual(p);
  });

  it('ignores unreadable or malformed saved data', () => {
    expect(parseProgress(null)).toEqual(emptyProgress());
    expect(parseProgress('{')).toEqual(emptyProgress());
    expect(parseProgress('[]')).toEqual(emptyProgress());
    expect(parseProgress('{"levels":[1]}')).toEqual(emptyProgress());
    const mixed = parseProgress(
      JSON.stringify({ levels: { level1: { bestFish: 3, bestTime: 20 }, level2: { bestFish: -1, bestTime: 5 }, level3: null } }),
    );
    expect(mixed).toEqual({ levels: { level1: { bestFish: 3, bestTime: 20, noHit: false, bell: false } } });
  });

  it('remembers a no-hit clear once earned', () => {
    const hit = recordCompletion(emptyProgress(), 'level1', { fish: 3, time: 40, hits: 2 });
    expect(hit.progress.levels.level1!.noHit).toBe(false);
    expect(hit.newNoHit).toBe(false);
    const clean = recordCompletion(hit.progress, 'level1', { fish: 1, time: 90, hits: 0 });
    expect(clean.newNoHit).toBe(true);
    const again = recordCompletion(clean.progress, 'level1', { fish: 1, time: 90, hits: 4 });
    expect(again.newNoHit).toBe(false);
    expect(again.progress.levels.level1!.noHit).toBe(true);
  });

  it('derives stars from the records (old saves without noHit still earn fish/time)', () => {
    expect(levelStars(undefined, 5, 60)).toEqual({ fish: false, time: false, noHit: false });
    const old = parseProgress(JSON.stringify({ levels: { level1: { bestFish: 5, bestTime: 50 } } })).levels.level1;
    const s = levelStars(old, 5, 60);
    expect(s).toEqual({ fish: true, time: true, noHit: false });
    expect(starCount(s)).toBe(2);
    expect(starString(s)).toBe('★★☆');
    expect(levelStars(old, 6, 45)).toEqual({ fish: false, time: false, noHit: false });
    expect(levelStars(old, 5, null).time).toBe(false);
  });

  it('formats play time as m:ss.t', () => {
    expect(formatTime(0)).toBe('0:00.0');
    expect(formatTime(9.96)).toBe('0:09.9');
    expect(formatTime(75.25)).toBe('1:15.2');
    expect(formatTime(-3)).toBe('0:00.0');
  });
});

describe('run start level', () => {
  it('defaults to the first level and remembers where a run began', () => {
    expect(newRun().startLevel).toBe(LEVELS[0]);
    expect(newRun('level2').startLevel).toBe('level2');
  });
});

describe('secret bells', () => {
  it('a bell is kept once a run with it is completed, and counts towards unlocks', async () => {
    const { bellCount, emptyProgress, recordCompletion } = await import('../../src/core/progress');
    const { BREEDS, breedUnlocked } = await import('../../src/core/breeds');
    let r = recordCompletion(emptyProgress(), 'level1', { fish: 1, time: 10, bell: true });
    expect(r.newBell).toBe(true);
    r = recordCompletion(r.progress, 'level1', { fish: 1, time: 9 });
    expect(r.newBell).toBe(false);
    expect(r.progress.levels.level1!.bell).toBe(true); // not lost by a later run without it
    r = recordCompletion(r.progress, 'level2', { fish: 1, time: 9, bell: true });
    expect(bellCount(r.progress)).toBe(2);
    expect(bellCount(r.progress, ['level1'])).toBe(1);
    const locked = BREEDS.filter((b) => !breedUnlocked(b, 2));
    expect(locked.map((b) => b.bells)).toEqual([4, 6, 8]);
    expect(BREEDS.filter((b) => !b.bells).length).toBe(8); // the original breeds stay free
  });
});
