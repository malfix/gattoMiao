import { describe, expect, it } from 'vitest';
import { DROWN_TIME, drownAt, SINK_TIME, SPLASH_TIME, STRUGGLE_TIME, touchesWater } from '../../src/core/drown';
import { WATER_Z } from '../../src/config';

describe('falling into the water', () => {
  it('stops at the surface: only open water, falling, at or below the surface', () => {
    expect(touchesWater(WATER_Z, -5, 0, null)).toBe(true);
    expect(touchesWater(WATER_Z + 0.1, -5, 0, null)).toBe(false); // still above
    expect(touchesWater(WATER_Z, 2, 0, null)).toBe(false); // jumping out
    expect(touchesWater(WATER_Z, -5, 1, null)).toBe(false); // over land
    expect(touchesWater(WATER_Z, -5, 0, WATER_Z)).toBe(false); // a raft at the surface
    expect(touchesWater(WATER_Z, -5, 0, -1)).toBe(true); // a sunken platform does not save it
  });

  it('splash, two seconds of struggling afloat, then it sinks', () => {
    expect(STRUGGLE_TIME).toBe(2);
    expect(drownAt(0).phase).toBe('splash');
    expect(drownAt(0).depth).toBe(0);
    expect(drownAt(SPLASH_TIME + 0.01).phase).toBe('struggle');
    expect(drownAt(SPLASH_TIME + STRUGGLE_TIME - 0.01).phase).toBe('struggle');
    expect(drownAt(SPLASH_TIME + STRUGGLE_TIME + 0.01).phase).toBe('sink');
    expect(drownAt(DROWN_TIME).phase).toBe('done');
    // Afloat: head and shoulders above the water for the whole struggle.
    for (let t = SPLASH_TIME; t < SPLASH_TIME + STRUGGLE_TIME; t += 0.05) expect(drownAt(t).depth).toBeLessThan(0.55);
    // Sinking goes all the way under.
    expect(drownAt(SPLASH_TIME + STRUGGLE_TIME + SINK_TIME - 0.001).depth).toBeGreaterThan(1.2);
  });

  it('moves smoothly between phases', () => {
    let prev = drownAt(0).depth;
    for (let t = 0.005; t < DROWN_TIME; t += 0.005) {
      const d = drownAt(t).depth;
      expect(Math.abs(d - prev)).toBeLessThan(0.05);
      prev = d;
    }
  });
});
