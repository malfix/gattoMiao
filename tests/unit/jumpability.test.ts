import { describe, expect, it } from 'vitest';
import { canCross, canCrossNaive, maxGap } from './support/jumpSim';

/**
 * Locks in the cat's real capabilities, and proves the level-design rules (maxGap) are achievable.
 * If you retune CAT constants, these tell you which level rules changed.
 */
describe('jump capabilities (simulated)', () => {
  it('climbs 1 block with a single jump, 2 only with a double jump, never 3', () => {
    expect(canCross({ gap: 0, takeoffH: 1, landingH: 2 }, { allowDash: false, allowDouble: false })).toBe(true);
    expect(canCross({ gap: 0, takeoffH: 1, landingH: 3 }, { allowDash: false, allowDouble: false })).toBe(false);
    expect(canCross({ gap: 0, takeoffH: 1, landingH: 3 }, { allowDash: false })).toBe(true);
    expect(canCross({ gap: 0, takeoffH: 1, landingH: 4 }, { allowDash: true })).toBe(false);
  });

  it('a single jump crosses a 2-cell gap but not 4', () => {
    expect(canCross({ gap: 2, takeoffH: 1, landingH: 1 }, { allowDash: false, allowDouble: false })).toBe(true);
    expect(canCross({ gap: 4, takeoffH: 1, landingH: 1 }, { allowDash: false, allowDouble: false })).toBe(false);
  });

  it('a 6-cell gap on the same level needs the dash (double jump alone reaches 5)', () => {
    expect(canCross({ gap: 5, takeoffH: 1, landingH: 1 }, { allowDash: false })).toBe(true);
    expect(canCross({ gap: 6, takeoffH: 1, landingH: 1 }, { allowDash: false })).toBe(false);
    expect(canCross({ gap: 6, takeoffH: 1, landingH: 1 }, { allowDash: true })).toBe(true);
  });

  for (const dh of [-2, -1, 0, 1, 2]) {
    const g = maxGap(dh);
    it(`design rule: landing ${dh >= 0 ? '+' : ''}${dh} across ${g} void cells works with human timing, 1 cell to spare`, () => {
      // jump at the edge, double jump at the peak, dash as the fall starts
      expect(canCrossNaive({ gap: g + 1, takeoffH: 3, landingH: 3 + dh }, { dash: true })).toBe(true);
    });
  }

  it('level 2 key jump (6 cells, 2 down) needs the dash even with good timing, and works with it', () => {
    expect(canCrossNaive({ gap: 6, takeoffH: 3, landingH: 1 }, { dash: false })).toBe(false);
    expect(canCrossNaive({ gap: 7, takeoffH: 3, landingH: 1 }, { dash: true })).toBe(true);
  });
});
