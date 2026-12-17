import { afterEach, describe, expect, it } from 'vitest';
import { viewFor } from '../../src/core/catPose';
import { blockDepth, cellDiagonal, entityDepth } from '../../src/core/depth';
import {
  cellTopCorner,
  fromView,
  getViewRotation,
  heightmapScreenBounds,
  inputToWorld,
  screenToWorld,
  setViewRotation,
  toView,
  vecFromView,
  vecToView,
  viewCell,
  worldCell,
  worldToScreen,
} from '../../src/core/iso';
import { isOccluded } from '../../src/core/occlusion';

/** A 5 × 3 level (width ≠ depth, to catch swapped axes). */
const W = 5;
const D = 3;
const ROTATIONS = [0, 1, 2, 3] as const;

afterEach(() => setViewRotation(0, 0, 0));

describe('view rotation', () => {
  it('normalises the rotation to 0..3', () => {
    setViewRotation(-1, W, D);
    expect(getViewRotation()).toBe(3);
    setViewRotation(6, W, D);
    expect(getViewRotation()).toBe(2);
  });

  it('turns the world a quarter clockwise on screen per step', () => {
    // World +x points down-right on screen; one clockwise turn makes it point down-left.
    setViewRotation(1, W, D);
    const a = worldToScreen(0, 0);
    const b = worldToScreen(1, 0);
    expect(b.x - a.x).toBeLessThan(0);
    expect(b.y - a.y).toBeGreaterThan(0);
  });

  for (const r of ROTATIONS) {
    describe(`rotation ${r}`, () => {
      it('round-trips points, vectors and cells', () => {
        setViewRotation(r, W, D);
        for (const [x, y] of [[0, 0], [1.25, 2.5], [4.9, 0.1]] as const) {
          const v = fromView(toView(x, y).x, toView(x, y).y);
          expect(v.x).toBeCloseTo(x);
          expect(v.y).toBeCloseTo(y);
          const d = vecFromView(vecToView(x, y).x, vecToView(x, y).y);
          expect(d.x).toBeCloseTo(x);
          expect(d.y).toBeCloseTo(y);
        }
        for (let cy = 0; cy < D; cy++)
          for (let cx = 0; cx < W; cx++) {
            const v = viewCell(cx, cy);
            expect(worldCell(v.x, v.y)).toEqual({ x: cx, y: cy });
          }
      });

      it('maps the level onto the positive view quadrant', () => {
        setViewRotation(r, W, D);
        const [vw, vd] = r % 2 ? [D, W] : [W, D];
        const seen = new Set<string>();
        for (let cy = 0; cy < D; cy++)
          for (let cx = 0; cx < W; cx++) {
            const v = viewCell(cx, cy);
            expect(v.x).toBeGreaterThanOrEqual(0);
            expect(v.y).toBeGreaterThanOrEqual(0);
            expect(v.x).toBeLessThan(vw);
            expect(v.y).toBeLessThan(vd);
            seen.add(`${v.x},${v.y}`);
          }
        expect(seen.size).toBe(W * D);
      });

      it('inverts worldToScreen with screenToWorld', () => {
        setViewRotation(r, W, D);
        const s = worldToScreen(3.5, 1.25, 2);
        const w = screenToWorld(s.x, s.y, 2);
        expect(w.x).toBeCloseTo(3.5);
        expect(w.y).toBeCloseTo(1.25);
      });

      it('keeps the controls screen-relative: right moves right, up moves up', () => {
        setViewRotation(r, W, D);
        const right = inputToWorld(1, 0);
        const a = worldToScreen(2, 2);
        const b = worldToScreen(2 + right.x, 2 + right.y);
        expect(b.x - a.x).toBeGreaterThan(0);
        expect(b.y - a.y).toBeCloseTo(0);
        const up = inputToWorld(0, -1);
        const c = worldToScreen(2 + up.x, 2 + up.y);
        expect(c.x - a.x).toBeCloseTo(0);
        expect(c.y - a.y).toBeLessThan(0);
      });

      it('shows the drawing that faces where the cat moves on screen', () => {
        setViewRotation(r, W, D);
        const right = inputToWorld(1, 0);
        expect(viewFor(right.x, right.y)).toEqual({ view: 'side', flip: false });
        const down = inputToWorld(0, 1);
        expect(viewFor(down.x, down.y)).toEqual({ view: 'front', flip: false });
      });

      it('places the top corner of a cell above its centre, half a tile up', () => {
        setViewRotation(r, W, D);
        const c = worldToScreen(2.5, 1.5, 1);
        expect(cellTopCorner(2, 1, 1)).toEqual({ x: c.x, y: c.y - 16 });
        // It is the topmost of the four world corners on screen.
        const corners = [[2, 1], [3, 1], [2, 2], [3, 2]].map(([x, y]) => worldToScreen(x!, y!, 1).y);
        expect(cellTopCorner(2, 1, 1).y).toBeCloseTo(Math.min(...corners));
      });

      it('draws cells nearer the viewer later, and an entity between its cell and the next', () => {
        setViewRotation(r, W, D);
        for (let cy = 0; cy < D; cy++)
          for (let cx = 0; cx < W; cx++) {
            const front = viewCell(cx, cy);
            const next = worldCell(front.x + 1, front.y);
            if (next.x < 0 || next.y < 0 || next.x >= W || next.y >= D) continue;
            expect(blockDepth(next.x, next.y, 0)).toBeGreaterThan(blockDepth(cx, cy, 9));
            const e = entityDepth(cx + 0.5, cy + 0.5, 1, 0.22);
            expect(e).toBeGreaterThan(blockDepth(cx, cy, 0));
            expect(e).toBeLessThan(blockDepth(next.x, next.y, 0));
          }
        expect(cellDiagonal(0, 0)).toBe(viewCell(0, 0).x + viewCell(0, 0).y);
      });

      it('bounds the map as the view shows it', () => {
        setViewRotation(r, W, D);
        const flat = Array.from({ length: D }, () => Array<number>(W).fill(0));
        const b = heightmapScreenBounds(flat);
        const xs: number[] = [];
        const ys: number[] = [];
        for (const [x, y] of [[0, 0], [W, 0], [0, D], [W, D]] as const) {
          const p = worldToScreen(x, y);
          xs.push(p.x);
          ys.push(p.y);
        }
        expect(b.x).toBeCloseTo(Math.min(...xs));
        expect(b.y).toBeCloseTo(Math.min(...ys));
        expect(b.width).toBeCloseTo(Math.max(...xs) - Math.min(...xs));
        expect(b.height).toBeCloseTo(Math.max(...ys) - Math.min(...ys));
      });
    });
  }

  it('finds the wall in front of the cat whichever way the view is turned', () => {
    // A tall wall along one side of a cat standing on flat ground: covered only when the
    // wall is the side nearer the viewer.
    const heights = [
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [1, 1, 1, 1, 1],
      [6, 6, 6, 6, 6],
    ];
    const covered = ROTATIONS.map((r) => {
      setViewRotation(r, 5, 4);
      const v = toView(2.5, 2.5);
      const front = Math.floor(v.x + 0.22 - 1e-6) + Math.floor(v.y + 0.22 - 1e-6);
      return isOccluded(heights, 2.5, 2.5, 1, front);
    });
    // Unturned, +y (the wall row) is toward the viewer; turned twice, it is behind.
    expect(covered[0]).toBe(true);
    expect(covered[2]).toBe(false);
  });
});
