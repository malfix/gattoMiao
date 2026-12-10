import { heightAt, type Level } from '../../../src/level/loader';
import { maxGap } from './jumpSim';

const key = (x: number, y: number, h: number) => `${x},${y},${h}`;
/** Height a cushion lets the cat climb (level design rule). */
const CUSHION_RISE = 4;
const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/** Cells the platform's footprint covers at some point of its path (sampled). */
export function platformCells(level: Level, i: number): { x: number; y: number }[] {
  const p = level.platforms[i]!;
  const out = new Map<string, { x: number; y: number }>();
  for (let s = 1; s < p.path.length; s++) {
    const [ax, ay] = p.path[s - 1]!;
    const [bx, by] = p.path[s]!;
    const n = Math.ceil(Math.hypot(bx - ax, by - ay) * 8);
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const y = ay + ((by - ay) * k) / n;
      for (let cx = Math.floor(x); cx < Math.ceil(x + p.w - 1e-6); cx++)
        for (let cy = Math.floor(y); cy < Math.ceil(y + p.d - 1e-6); cy++) out.set(`${cx},${cy}`, { x: cx, y: cy });
    }
  }
  return [...out.values()];
}

/**
 * Surfaces the cat can stand on safely, per cell: terrain tops (minus hazard cells)
 * and every cell a moving platform passes over (at its top height).
 * Crates count as walkable: the cat can always scratch them away.
 */
function surfaces(level: Level): Map<string, number[]> {
  const out = new Map<string, number[]>();
  const add = (x: number, y: number, h: number) => {
    const k = `${x},${y}`;
    const list = out.get(k) ?? [];
    if (!list.includes(h)) list.push(h);
    out.set(k, list);
  };
  const hazard = new Set(level.hazards.map((h) => `${h.x},${h.y}`));
  for (let y = 0; y < level.depth; y++)
    for (let x = 0; x < level.width; x++) {
      const h = heightAt(level, x, y);
      if (h > 0 && !hazard.has(`${x},${y}`)) add(x, y, h);
    }
  level.platforms.forEach((p, i) => {
    for (const c of platformCells(level, i)) add(c.x, c.y, p.z);
  });
  return out;
}

/** Set of "x,y,h" surfaces reachable from a start cell, under the jump design rules. */
export function reachableFrom(level: Level, sx: number, sy: number): Set<string> {
  const surf = surfaces(level);
  const at = (x: number, y: number) => surf.get(`${x},${y}`) ?? [];
  const seen = new Set<string>();
  const queue: [number, number, number][] = [[sx, sy, heightAt(level, sx, sy)]];
  seen.add(key(...queue[0]!));
  const cushion = new Set(level.cushions.map((c) => `${c.x},${c.y},${heightAt(level, c.x, c.y)}`));
  const visit = (cx: number, cy: number, hb: number) => {
    const kk = key(cx, cy, hb);
    if (!seen.has(kk)) {
      seen.add(kk);
      queue.push([cx, cy, hb]);
    }
  };
  while (queue.length) {
    const [x, y, h] = queue.shift()!;
    // Cushion: held bounce + double jump climbs up to CUSHION_RISE onto a cell at most one gap away
    // (verified in cushion.test.ts). Cells in between must not be taller than the landing.
    if (cushion.has(key(x, y, h)))
      for (const [dx, dy] of DIRS)
        for (let k = 1; k <= 2; k++) {
          const cx = x + dx * k;
          const cy = y + dy * k;
          const between = k === 2 ? heightAt(level, x + dx, y + dy) : 0;
          for (const hb of at(cx, cy)) if (hb <= h + CUSHION_RISE && between <= hb) visit(cx, cy, hb);
        }
    for (const [dx, dy] of DIRS) {
      // Highest terrain passed over so far (cells strictly between take-off and landing).
      let between = 0;
      for (let k = 1; k <= 8; k++) {
        const cx = x + dx * k;
        const cy = y + dy * k;
        if (cx < 0 || cy < 0 || cx >= level.width || cy >= level.depth) break;
        for (const hb of at(cx, cy)) {
          const gap = k - 1;
          if (between > Math.min(h, hb) && gap > 0) continue; // something taller in the way
          if (gap > maxGap(hb - h)) continue;
          visit(cx, cy, hb);
        }
        between = Math.max(between, heightAt(level, cx, cy));
        if (between > h + 2) break;
      }
    }
  }
  return seen;
}

/** True if some reachable surface is on cell (x, y). */
export const reaches = (set: Set<string>, x: number, y: number) => [...set].some((k) => k.startsWith(`${x},${y},`));
