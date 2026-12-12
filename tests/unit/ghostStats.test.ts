import { describe, expect, it } from 'vitest';
import { GHOST_RATE, ghostAt, GhostRecorder, parseGhost, serializeGhost } from '../../src/core/ghost';
import { addStat, emptyStats, formatDuration, parseStats } from '../../src/core/stats';

describe('ghost', () => {
  it('records at a fixed rate of play time, whatever the step', () => {
    const r = new GhostRecorder();
    for (let t = 0; t <= 2; t += 1 / 120) r.sample(t, t, 0, 1);
    const g = r.finish(2);
    expect(g.points.length / 3).toBeCloseTo(2 * GHOST_RATE + 1, -0.5);
  });

  it('interpolates between samples and holds the end', () => {
    const g = { time: 1, points: [0, 0, 1, 1, 0, 1, 2, 0, 2] };
    expect(ghostAt(g, 0.5 / GHOST_RATE)).toMatchObject({ x: 0.5, z: 1, done: false });
    expect(ghostAt(g, 10)).toMatchObject({ x: 2, z: 2, done: true });
    expect(ghostAt({ time: 1, points: [] }, 0)).toBeNull();
  });

  it('round-trips through storage at 1/100 tile, rejecting junk', () => {
    const g = { time: 12.3456, points: [1.234, 5.678, 2, 3, 4, 5] };
    const back = parseGhost(serializeGhost(g))!;
    expect(back.time).toBeCloseTo(12.346, 3);
    expect(back.points).toEqual([1.23, 5.68, 2, 3, 4, 5]);
    expect(parseGhost('{"t":1,"p":[1,2]}')).toBeNull();
    expect(parseGhost('nope')).toBeNull();
    expect(parseGhost(null)).toBeNull();
  });
});

describe('stats', () => {
  it('adds, never below zero, and survives bad data', () => {
    const s = emptyStats();
    addStat(s, 'fish', 3);
    addStat(s, 'fish', -10);
    expect(s.fish).toBe(0);
    const p = parseStats('{"fish": 4, "jumps": "x", "playTime": -1}');
    expect(p.fish).toBe(4);
    expect(p.jumps).toBe(0);
    expect(p.playTime).toBe(0);
    expect(parseStats('{').fish).toBe(0);
  });

  it('formats durations', () => {
    expect(formatDuration(42.9)).toBe('42 s');
    expect(formatDuration(185)).toBe('3 min 05 s');
    expect(formatDuration(3720)).toBe('1 h 02 min');
  });
});
