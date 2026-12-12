import { reachableFrom } from '../level/graph';
import { heightAt, type Level } from '../level/loader';

/**
 * Hidden paw prints: three per shipped level, placed automatically on reachable ground, away from
 * the start and the exit and from anything else in the level, at least PRINT_SPACING apart.
 * Collected prints (saved as soon as picked up) unlock the pages of the album.
 */
export const PRINTS_PER_LEVEL = 3;
const PRINT_SPACING = 4;

const cellHash = (x: number, y: number) => (Math.imul(x * 73856093 ^ y * 19349663, 2654435761) >>> 0) / 4294967296;

/** Cells occupied by something (no print there). */
function occupied(level: Level): Set<string> {
  const out = new Set<string>();
  const add = (x: number, y: number) => out.add(`${x},${y}`);
  for (const p of [level.spawn, level.exit, ...level.fish, ...level.checkpoints, ...level.breakables, ...level.hazards, ...level.cushions, ...level.crumbles, ...level.switches, ...level.plates]) add(p.x, p.y);
  if (level.bell) add(level.bell.x, level.bell.y);
  for (const e of level.enemies) for (const [x, y] of e.path) add(Math.round(x), Math.round(y));
  for (const s of [...level.switches, ...level.plates]) for (const [x, y] of [...s.bridge, ...s.gate]) add(x, y);
  return out;
}

/** Where the paw prints of a level are (deterministic). */
export function printSpots(level: Level, count = PRINTS_PER_LEVEL): { x: number; y: number; z: number }[] {
  const reach = reachableFrom(level, level.spawn.x, level.spawn.y);
  const busy = occupied(level);
  const cand: { x: number; y: number; z: number; score: number }[] = [];
  for (const k of reach) {
    const [x, y, h] = k.split(',').map(Number) as [number, number, number];
    if (heightAt(level, x, y) !== h || busy.has(`${x},${y}`)) continue; // terrain only
    // Out of the way: far from both the start and the exit (plus a pinch of noise for variety).
    const d = Math.min(Math.hypot(x - level.spawn.x, y - level.spawn.y), Math.hypot(x - level.exit.x, y - level.exit.y));
    cand.push({ x, y, z: h, score: d + h * 0.5 + cellHash(x, y) * 2 });
  }
  cand.sort((a, b) => b.score - a.score || a.x - b.x || a.y - b.y);
  const out: { x: number; y: number; z: number }[] = [];
  for (const c of cand) {
    if (out.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < PRINT_SPACING)) continue;
    out.push({ x: c.x, y: c.y, z: c.z });
    if (out.length === count) break;
  }
  return out;
}

/** Album pages: one per breed, unlocked every 4 prints, and the explorer's diploma for all of them. */
export const PRINTS_PER_PAGE = 4;
