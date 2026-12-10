import type { Box3 } from './aabb';
import type { Cat } from './cat';
import { bodyBox } from './physics';

/** Bounce speed off a cushion, tiles/s: apex ≈ v² / 2g (g = 30). */
export const CUSHION_VZ = 12; // ≈ 2.4 tiles
/** Bounce speed while jump is held: apex ≈ 4.5 tiles, + double jump ≈ 5.8. */
export const CUSHION_VZ_HELD = 16.5;
/** Feet within this distance of the cushion top (its maxZ) count as touching it. */
const CONTACT = 0.05;

/**
 * Bounces the cat off the first cushion it is standing on (or took off from this very step).
 * The bounce replaces a normal jump, refunds the double jump and the air dash.
 * Returns the index of the cushion used, or -1.
 */
export function cushionBounce(cat: Cat, cushions: readonly Box3[], jumpHeld: boolean): number {
  const b = cat.body;
  if (b.vz > CUSHION_VZ) return -1; // already flying up from a bounce
  const f = bodyBox(b);
  for (let i = 0; i < cushions.length; i++) {
    const c = cushions[i]!;
    const overXY = f.minX < c.maxX && f.maxX > c.minX && f.minY < c.maxY && f.maxY > c.minY;
    if (!overXY || Math.abs(b.z - c.maxZ) > CONTACT) continue;
    b.vz = jumpHeld ? CUSHION_VZ_HELD : CUSHION_VZ;
    b.grounded = false;
    b.ground = null;
    cat.jumps = 1;
    cat.coyote = 0;
    cat.jumpBuffer = 0;
    cat.jumpCuttable = false;
    cat.airDashUsed = false;
    cat.dashTimer = 0;
    return i;
  }
  return -1;
}
