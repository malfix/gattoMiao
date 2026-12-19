import type { BoxPairDef } from '../level/schema';

/** The cat goes in when its centre is this close (per axis) to a box centre. */
export const BOX_ENTER = 0.28;
/** A pair re-arms once the cat is this far (per axis) from both of its boxes. */
export const BOX_LEAVE = 0.7;

export interface BoxPairState {
  def: BoxPairDef;
  /** Surface heights of the two boxes. */
  za: number;
  zb: number;
  /** False right after a trip, until the cat has stepped away from both boxes. */
  armed: boolean;
}

export const makeBoxPairs = (defs: BoxPairDef[], heightAt: (x: number, y: number) => number): BoxPairState[] =>
  defs.map((def) => ({ def, za: heightAt(def.a[0], def.a[1]), zb: heightAt(def.b[0], def.b[1]), armed: true }));

const near = (x: number, y: number, c: [number, number], d: number) => Math.abs(x - (c[0] + 0.5)) < d && Math.abs(y - (c[1] + 0.5)) < d;

/**
 * Cardboard boxes for this step: if the cat stands (grounded, at the box's surface) in an armed
 * box, returns the trip — which pair, where it went in and where it comes out (cell centre, on the
 * other box's surface). Disarms the pair until the cat has left both boxes.
 */
export function stepBoxes(
  pairs: BoxPairState[],
  cat: { x: number; y: number; z: number; grounded: boolean },
): { pair: number; from: { x: number; y: number; z: number }; to: { x: number; y: number; z: number } } | null {
  for (let i = 0; i < pairs.length; i++) {
    const p = pairs[i]!;
    if (!p.armed) {
      if (!near(cat.x, cat.y, p.def.a, BOX_LEAVE) && !near(cat.x, cat.y, p.def.b, BOX_LEAVE)) p.armed = true;
      continue;
    }
    if (!cat.grounded) continue;
    for (const [inn, out, zi, zo] of [
      [p.def.a, p.def.b, p.za, p.zb],
      [p.def.b, p.def.a, p.zb, p.za],
    ] as const) {
      if (Math.abs(cat.z - zi) > 0.05 || !near(cat.x, cat.y, inn, BOX_ENTER)) continue;
      p.armed = false;
      return { pair: i, from: { x: inn[0] + 0.5, y: inn[1] + 0.5, z: zi }, to: { x: out[0] + 0.5, y: out[1] + 0.5, z: zo } };
    }
  }
  return null;
}
