import { describe, expect, it } from 'vitest';
import { LEVELS } from '../../src/config';
import {
  emptyProgress,
  formatTime,
  isCompleted,
  isUnlocked,
  parseProgress,
  recordCompletion,
  serializeProgress,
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
    expect(fasterFewerFish.progress.levels.level1).toEqual({ bestFish: 5, bestTime: 30.5 });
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
    expect(mixed).toEqual({ levels: { level1: { bestFish: 3, bestTime: 20 } } });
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
