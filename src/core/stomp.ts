import type { Box3 } from './aabb';
import type { Cat } from './cat';
import type { EnemyType } from '../level/schema';
import { isVulnerable, type EnemyBrain } from './enemyAI';

/** Bounce speed off a stomped enemy, tiles/s: apex ≈ v² / 2g (g = 30) ≈ 1.4 tiles. */
export const STOMP_VZ = 9;
/** Bounce speed while jump is held: apex ≈ 2.4 tiles. */
export const STOMP_VZ_HELD = 12;
/**
 * Feet must have been at least this far up the enemy's hitbox (fraction of its height) on the
 * previous step: a cat walking or jumping into its side is hit, one dropping on top stomps.
 */
const TOP_FRACTION = 0.5;

/**
 * What landing on an enemy does: 'stomp' knocks it (kills it, or stuns a rival cat like a
 * scratch would), 'spiked' hurts the cat (a curled hedgehog), 'none' is no stomp at all.
 */
export type StompResult = 'stomp' | 'spiked' | 'none';

/**
 * Whether the cat, falling before this step from `prevZ` with speed `prevVz`, came down on
 * top of `enemy` (its hitbox) and now touches it.
 */
export function landsOn(prevZ: number, prevVz: number, feet: Box3, enemy: Box3): boolean {
  if (prevVz >= 0) return false;
  if (prevZ < enemy.minZ + (enemy.maxZ - enemy.minZ) * TOP_FRACTION) return false;
  const overXY = feet.minX < enemy.maxX && feet.maxX > enemy.minX && feet.minY < enemy.maxY && feet.maxY > enemy.minY;
  return overXY && feet.minZ <= enemy.maxZ;
}

/** Stomp rules by kind: a curled hedgehog is all spines; every other enemy can be stomped. */
export function stompResult(type: EnemyType, brain: EnemyBrain): Exclude<StompResult, 'none'> {
  return type === 'riccio' && !isVulnerable(brain) ? 'spiked' : 'stomp';
}

/** Bounces the cat up off a stomped enemy, refunding the double jump and the air dash. */
export function stompBounce(cat: Cat, jumpHeld: boolean): void {
  const b = cat.body;
  b.vz = jumpHeld ? STOMP_VZ_HELD : STOMP_VZ;
  b.grounded = false;
  b.ground = null;
  cat.jumps = 1;
  cat.coyote = 0;
  cat.jumpBuffer = 0;
  cat.jumpCuttable = false;
  cat.airDashUsed = false;
  cat.dashTimer = 0;
}
