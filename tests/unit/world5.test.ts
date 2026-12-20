import { describe, expect, it } from 'vitest';
import { bridgeHint, bridgeSolidIn, bridgeViewMask } from '../../src/core/lightBridges';
import { mirrorLevel } from '../../src/core/variants';
import { reachableFrom, reaches } from '../../src/level/graph';
import { LevelError, parseLevel } from '../../src/level/loader';
import type { LevelData } from '../../src/level/schema';

/** Shore (h1) at x 0..1 and 18..19 over 16 cells of water, 3 rows deep: no jump crosses it. */
const wide = (lightBridges: LevelData['lightBridges']): LevelData => ({
  name: 'wide',
  heights: Array.from({ length: 3 }, () => Array.from({ length: 20 }, (_, x) => (x <= 1 || x >= 18 ? 1 : 0))),
  spawn: { x: 0, y: 1 },
  exit: { x: 19, y: 1, requires: 0 },
  lightBridges,
});
const row = (a: number, b: number): [number, number][] => Array.from({ length: b - a + 1 }, (_, i) => [a + i, 1]);
const crosses = (bridges: LevelData['lightBridges']) => {
  const l = parseLevel(wide(bridges));
  return reaches(reachableFrom(l, 0, 1), 19, 1);
};

describe('shadow bridges', () => {
  it('are solid in every view but their own', () => {
    const b = { view: 2, shadow: true };
    expect([0, 1, 2, 3].map((v) => bridgeSolidIn(b, v))).toEqual([true, true, false, true]);
    expect([0, 1, 2, 3].map((v) => bridgeSolidIn({ view: 2 }, v))).toEqual([false, false, true, false]);
    expect(bridgeViewMask(b)).toBe(0b1011);
    expect(bridgeViewMask({ view: 2 })).toBe(0b0100);
  });

  it('show a turn only while dissolved', () => {
    expect(bridgeHint(2, { view: 2, shadow: true })).toBe('⟳');
    expect(bridgeHint(0, { view: 2, shadow: true })).toBe('');
    expect(bridgeHint(0, { view: 2 })).toBe('⟳⟳');
  });

  it('chain with a light bridge only when some view holds both', () => {
    // Light bridge lit in view 1 + shadow bridge dissolved in view 1: never both solid.
    expect(crosses([{ cells: row(2, 9), z: 1, view: 1 }, { cells: row(10, 17), z: 1, view: 1, shadow: true }])).toBe(false);
    // Light bridge lit in view 1 + shadow bridge dissolved in view 3: both solid in view 1.
    expect(crosses([{ cells: row(2, 9), z: 1, view: 1 }, { cells: row(10, 17), z: 1, view: 3, shadow: true }])).toBe(true);
    // Two shadow bridges: some view always holds both.
    expect(crosses([{ cells: row(2, 9), z: 1, view: 0, shadow: true }, { cells: row(10, 17), z: 1, view: 1, shadow: true }])).toBe(true);
  });

  it('are read from level files, and mirrored like light bridges', () => {
    const raw = wide([{ cells: row(2, 17), z: 1, view: 1, shadow: true }]);
    expect(parseLevel(raw).lightBridges[0]).toEqual({ cells: row(2, 17), z: 1, view: 1, shadow: true });
    expect(mirrorLevel(raw).lightBridges![0]!.view).toBe(3);
    expect(mirrorLevel(raw).lightBridges![0]!.shadow).toBe(true);
    expect(() => parseLevel(wide([{ cells: row(2, 17), z: 1, view: 1, shadow: 'yes' as unknown as boolean }]))).toThrow(LevelError);
  });
});
