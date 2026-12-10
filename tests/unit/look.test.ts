import { describe, expect, it } from 'vitest';
import { BREEDS, DEFAULT_BREED_ID, breedById } from '../../src/core/breeds';
import { choosePose, POSE_FRAMES, RUN_STRIDE, viewFor, type PoseInput } from '../../src/core/catPose';
import { inputToWorld } from '../../src/core/iso';
import { isOccluded } from '../../src/core/occlusion';

describe('breeds', () => {
  it('have unique ids and include the default', () => {
    const ids = BREEDS.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(DEFAULT_BREED_ID);
  });

  it('falls back to the default breed for unknown or missing ids', () => {
    expect(breedById('siamese').id).toBe('siamese');
    expect(breedById('unicorno').id).toBe(DEFAULT_BREED_ID);
    expect(breedById(null).id).toBe(DEFAULT_BREED_ID);
  });

  it('keep drawing sizes modest (collision is the same for all)', () => {
    for (const b of BREEDS) {
      expect(b.size).toBeGreaterThan(0.85);
      expect(b.size).toBeLessThan(1.2);
    }
  });
});

describe('choosePose', () => {
  const base: PoseInput = { grounded: true, vz: 0, speed: 0, dashing: false, scratching: false, runDistance: 0, time: 1 };

  it('prioritises scratch, then dash, then air poses', () => {
    expect(choosePose({ ...base, scratching: true, dashing: true, grounded: false }).name).toBe('scratch');
    expect(choosePose({ ...base, dashing: true, grounded: false }).name).toBe('dash');
    expect(choosePose({ ...base, grounded: false, vz: 5 }).name).toBe('jump');
    expect(choosePose({ ...base, grounded: false, vz: -5 }).name).toBe('fall');
  });

  it('cycles run frames with distance travelled', () => {
    const frames = [0, 1, 2, 3, 4].map((i) => choosePose({ ...base, speed: 4, runDistance: (i + 0.5) * RUN_STRIDE }).frame);
    expect(frames).toEqual([0, 1, 2, 3, 0]);
  });

  it('stands (idle or blink) when slow on the ground', () => {
    expect(['idle', 'blink']).toContain(choosePose({ ...base, speed: 0.1 }).name);
    expect(choosePose({ ...base, time: 0.05 }).name).toBe('blink');
  });

  it('only returns frames that exist', () => {
    for (let t = 0; t < 10; t += 0.07) {
      const p = choosePose({ ...base, time: t, speed: t % 2, runDistance: t * 3 });
      expect(p.frame).toBeLessThan(POSE_FRAMES[p.name]);
    }
  });
});

describe('viewFor', () => {
  // Screen input directions (what the player presses) → expected drawing.
  const cases: [string, number, number, string, boolean][] = [
    ['right', 1, 0, 'side', false],
    ['down-right', 1, 1, 'front34', false],
    ['down', 0, 1, 'front', false],
    ['down-left', -1, 1, 'front34', true],
    ['left', -1, 0, 'side', true],
    ['up-left', -1, -1, 'back34', true],
    ['up', 0, -1, 'back', false],
    ['up-right', 1, -1, 'back34', false],
  ];
  for (const [name, ix, iy, view, flip] of cases)
    it(`pressing ${name} shows ${view}${flip ? ' (mirrored)' : ''}`, () => {
      const l = Math.hypot(ix, iy);
      const w = inputToWorld(ix / l, iy / l);
      expect(viewFor(w.x, w.y)).toEqual({ view, flip });
    });

  it('is stable for a zero vector', () => {
    expect(viewFor(0, 0).view).toBe('side');
  });
});

describe('isOccluded', () => {
  const flat = () => Array.from({ length: 6 }, () => Array.from({ length: 6 }, () => 1));
  const front = (x: number, y: number) => Math.floor(x) + Math.floor(y);

  it('is false on open flat ground', () => {
    expect(isOccluded(flat(), 1.5, 1.5, 1, front(1.5, 1.5))).toBe(false);
  });

  it('is true behind a tall column in front (screen-below) of the cat', () => {
    const h = flat();
    h[2]![2] = 4;
    expect(isOccluded(h, 1.5, 1.5, 1, front(1.5, 1.5))).toBe(true);
  });

  it('ignores columns behind the cat and columns off to the side', () => {
    const h = flat();
    h[0]![0] = 6; // behind
    h[1]![4] = 6; // far to the right on screen
    expect(isOccluded(h, 1.5, 1.5, 1, front(1.5, 1.5))).toBe(false);
  });

  it('is false once the cat is above the column', () => {
    const h = flat();
    h[2]![2] = 3;
    expect(isOccluded(h, 1.5, 1.5, 5, front(1.5, 1.5))).toBe(false);
  });
});
