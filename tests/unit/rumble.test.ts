import { describe, expect, it } from 'vitest';
import { landingAmount, RUMBLE, RUMBLE_DESIGN_LEVEL, scaleRumble } from '../../src/core/rumble';

describe('rumble', () => {
  it('plays the table as designed at the design level', () => {
    expect(scaleRumble(RUMBLE.hurt, RUMBLE_DESIGN_LEVEL)).toEqual(RUMBLE.hurt);
  });

  it('is silent at level 0 or amount 0', () => {
    expect(scaleRumble(RUMBLE.hurt, 0)).toBeNull();
    expect(scaleRumble(RUMBLE.land, 6, 0)).toBeNull();
  });

  it('scales with the level and clamps magnitudes to 1', () => {
    const low = scaleRumble(RUMBLE.bossHit, 3)!;
    expect(low.strong).toBeCloseTo(0.4);
    const max = scaleRumble(RUMBLE.bossDown, 10)!;
    expect(max.strong).toBe(1);
    expect(max.weak).toBeCloseTo(1);
    expect(max.ms).toBe(RUMBLE.bossDown.ms);
  });

  it('keeps every effect within the motors range, short except the finales', () => {
    for (const [name, e] of Object.entries(RUMBLE)) {
      expect(e.strong, name).toBeGreaterThanOrEqual(0);
      expect(e.strong, name).toBeLessThanOrEqual(1);
      expect(e.weak, name).toBeGreaterThanOrEqual(0);
      expect(e.weak, name).toBeLessThanOrEqual(1);
      if (!['bossDown', 'clear', 'hurt', 'bossSlam'].includes(name)) expect(e.ms, name).toBeLessThanOrEqual(150);
    }
  });

  it('getting hurt and the boss are the strongest events', () => {
    const peak = Math.min(RUMBLE.hurt.strong, RUMBLE.bossHit.strong, RUMBLE.bossDown.strong);
    for (const [name, e] of Object.entries(RUMBLE)) if (!['hurt', 'bossHit', 'bossDown'].includes(name)) expect(e.strong, name).toBeLessThan(peak);
  });

  it('only real falls rumble on landing', () => {
    expect(landingAmount(0.3)).toBe(0);
    expect(landingAmount(0.5)).toBeCloseTo(0.3);
    expect(landingAmount(1)).toBeCloseTo(1);
  });
});
