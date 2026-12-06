import { STEP } from '../../../src/config';
import { makeCat, NO_INPUT, updateCat } from '../../../src/core/cat';
import { CollisionWorld } from '../../../src/core/world';

export interface JumpCase {
  /** Void cells between take-off and landing column. */
  gap: number;
  takeoffH: number;
  landingH: number;
}

const ROW = 7;
const TOWARD = { moveX: Math.SQRT1_2, moveY: Math.SQRT1_2 }; // world +x

/**
 * Searches double-jump and dash timings for a run-up jump across `gap` void cells along +x.
 * Returns true if any timing lands on the far side.
 */
export function canCross(c: JumpCase, opts: { allowDash: boolean; allowDouble?: boolean }): boolean {
  const allowDouble = opts.allowDouble ?? true;
  const startEdge = 4; // take-off columns 0..3
  const land0 = startEdge + c.gap;
  const width = land0 + 6;
  const heights = Array.from({ length: ROW }, () =>
    Array.from({ length: width }, (_, x) => (x < startEdge ? c.takeoffH : x >= land0 ? c.landingH : 0)),
  );
  const world = new CollisionWorld(heights);
  const doubles = allowDouble ? range(0.05, 0.8, 0.05) : [Infinity];
  const dashes = opts.allowDash ? range(0, 1.3, 0.05) : [Infinity];
  // Take-off: jump when the footprint is about to leave the last column.
  for (const tDouble of doubles)
    for (const tDash of dashes) {
      const cat = makeCat(0.5, ROW / 2, c.takeoffH);
      let tJump = -1;
      for (let i = 0; i < 600; i++) {
        const t = i * STEP;
        const b = cat.body;
        let jumpPressed = false;
        if (tJump < 0 && b.x + b.r >= startEdge - 0.02) {
          tJump = t;
          jumpPressed = true;
        }
        const since = tJump < 0 ? -1 : t - tJump;
        if (since > 0 && Math.abs(since - tDouble) < STEP / 2) jumpPressed = true;
        const dashPressed = since > 0 && Math.abs(since - tDash) < STEP / 2;
        const ahead = b.x < land0 + 1.5;
        updateCat(cat, { ...NO_INPUT, ...(ahead ? TOWARD : {}), jumpPressed, jumpHeld: true, dashPressed }, STEP, world);
        if (b.grounded && tJump >= 0 && b.x > land0 - b.r) return Math.abs(b.z - c.landingH) < 1e-3;
        if (b.z < Math.min(c.takeoffH, c.landingH) - 1) break;
      }
    }
  return false;
}

/**
 * Human-style timing instead of a search: jump at the edge, double jump at the peak,
 * then (if allowed) dash as soon as the fall starts (vz < -dashAtVz).
 */
export function canCrossNaive(c: JumpCase, opts: { dash: boolean; dashAtVz?: number }): boolean {
  const startEdge = 4;
  const land0 = startEdge + c.gap;
  const width = land0 + 6;
  const heights = Array.from({ length: ROW }, () =>
    Array.from({ length: width }, (_, x) => (x < startEdge ? c.takeoffH : x >= land0 ? c.landingH : 0)),
  );
  const world = new CollisionWorld(heights);
  const cat = makeCat(0.5, ROW / 2, c.takeoffH);
  let phase = 0; // 0 run, 1 first jump, 2 double done, 3 dash done
  for (let i = 0; i < 600; i++) {
    const b = cat.body;
    let jumpPressed = false;
    let dashPressed = false;
    if (phase === 0 && b.x + b.r >= startEdge - 0.02) {
      jumpPressed = true;
      phase = 1;
    } else if (phase === 1 && b.vz <= 0) {
      jumpPressed = true;
      phase = 2;
    } else if (phase === 2 && opts.dash && b.vz < -(opts.dashAtVz ?? 2)) {
      dashPressed = true;
      phase = 3;
    }
    const ahead = b.x < land0 + 1.5;
    updateCat(cat, { ...NO_INPUT, ...(ahead ? TOWARD : {}), jumpPressed, jumpHeld: true, dashPressed }, STEP, world);
    if (b.grounded && phase > 0 && b.x > land0 - b.r) return Math.abs(b.z - c.landingH) < 1e-3;
    if (b.z < Math.min(c.takeoffH, c.landingH) - 1) break;
  }
  return false;
}

function range(a: number, b: number, step: number): number[] {
  const out: number[] = [];
  for (let v = a; v <= b + 1e-9; v += step) out.push(+v.toFixed(4));
  return out;
}

/**
 * Comfortable design rules used by the level checker: the largest void gap (in cells, along an axis)
 * the cat can cross for a height difference (landing - takeoff), using every ability.
 * Measured maxima (gap cells) with the default CAT tuning:
 *
 *   dh   single  double  dash+double
 *   -1     3       5        8
 *    0     2       5        8
 *   +1     2       4        7
 *   +2     -       4        6
 *
 * Rules keep ~2 cells of margin below the dash+double maximum. A 6-cell gap on the same level
 * therefore requires the dash. Validated against canCross() in jumpability.test.ts.
 */
export function maxGap(dh: number): number {
  if (dh >= 3) return -1; // unreachable
  if (dh === 2) return 2;
  if (dh === 1) return 4;
  return 6;
}
