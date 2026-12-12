import { heightAt, type Level } from './loader';

/**
 * Level design rules and checks, shared by the tests and the level editor: which surfaces the cat
 * can reach from where, and an optimistic route time (for par times). Pure, no Phaser.
 */

/**
 * Widest void (cells along one axis) the level rules allow for a landing dh blocks higher;
 * -1 = unreachable. Measured in simulation (tests/unit/jumpability.test.ts), with a cell to spare.
 */
export function maxGap(dh: number): number {
  if (dh >= 3) return -1;
  if (dh === 2) return 2;
  if (dh === 1) return 4;
  return 6;
}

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

/** Height of the palisade blocking a gate cell until its lever is pulled. */
const GATE_BLOCKS = 3;

/**
 * Level state that changes the map: which levers are pulled (bridges up, gates down).
 * Effective column height: gate cells are GATE_BLOCKS taller while closed.
 */
interface World {
  level: Level;
  pulled: ReadonlySet<number>;
  h(x: number, y: number): number;
  mud: Set<string>;
}

function makeWorld(level: Level, pulled: ReadonlySet<number> = new Set()): World {
  const raise = new Map<string, number>();
  level.switches.forEach((sw, i) => {
    if (!pulled.has(i)) for (const [x, y] of sw.gate) raise.set(`${x},${y}`, GATE_BLOCKS);
  });
  const mud = new Set<string>();
  for (let y = 0; y < level.depth; y++) for (let x = 0; x < level.width; x++) if (level.materials[y]![x] === 'fango') mud.add(`${x},${y}`);
  return { level, pulled, h: (x, y) => heightAt(level, x, y) + (raise.get(`${x},${y}`) ?? 0), mud };
}

/**
 * Surfaces the cat can stand on safely, per cell: terrain tops (minus hazard cells), every cell a
 * moving platform passes over (at its top height), crumbling planks, and raised bridges.
 * Crates count as walkable: the cat can always scratch them away.
 */
function surfaces(w: World): Map<string, number[]> {
  const level = w.level;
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
      const h = w.h(x, y);
      if (h > 0 && !hazard.has(`${x},${y}`)) add(x, y, h);
    }
  level.platforms.forEach((p, i) => {
    for (const c of platformCells(level, i)) add(c.x, c.y, p.z);
  });
  for (const c of level.crumbles) add(c.x, c.y, c.z ?? heightAt(level, c.x, c.y));
  level.switches.forEach((sw, i) => {
    if (w.pulled.has(i)) for (const [x, y] of sw.bridge) add(x, y, sw.z ?? heightAt(level, sw.x, sw.y));
  });
  return out;
}

type Move = { x: number; y: number; h: number; k: number; kind: 'walk' | 'jump' | 'bounce' };

/** Every surface reachable in one move from (x, y, h), under the jump design rules. */
function moves(w: World, surf: Map<string, number[]>, cushion: Set<string>, x: number, y: number, h: number): Move[] {
  const level = w.level;
  const at = (cx: number, cy: number) => surf.get(`${cx},${cy}`) ?? [];
  const out: Move[] = [];
  // Cushion: held bounce + double jump climbs up to CUSHION_RISE onto a cell at most one gap away
  // (verified in cushion.test.ts). Cells in between must not be taller than the landing.
  if (cushion.has(key(x, y, h)))
    for (const [dx, dy] of DIRS)
      for (let k = 1; k <= 2; k++) {
        const cx = x + dx * k;
        const cy = y + dy * k;
        const between = k === 2 ? w.h(x + dx, y + dy) : 0;
        for (const hb of at(cx, cy)) if (hb <= h + CUSHION_RISE && between <= hb) out.push({ x: cx, y: cy, h: hb, k, kind: 'bounce' });
      }
  // From mud the run is slow: at most a 1-cell gap.
  const gapCap = w.mud.has(`${x},${y}`) && heightAt(level, x, y) === h ? 1 : Infinity;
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
        if (gap > Math.min(gapCap, maxGap(hb - h))) continue;
        out.push({ x: cx, y: cy, h: hb, k, kind: k === 1 && hb === h ? 'walk' : 'jump' });
      }
      between = Math.max(between, w.h(cx, cy));
      if (between > h + 2) break;
    }
  }
  return out;
}

const cushionSet = (level: Level) => new Set(level.cushions.map((c) => key(c.x, c.y, heightAt(level, c.x, c.y))));

function flood(w: World, sx: number, sy: number, sh: number): Set<string> {
  const surf = surfaces(w);
  const cushion = cushionSet(w.level);
  const seen = new Set<string>([key(sx, sy, sh)]);
  const queue: [number, number, number][] = [[sx, sy, sh]];
  while (queue.length) {
    const [x, y, h] = queue.shift()!;
    for (const m of moves(w, surf, cushion, x, y, h)) {
      const kk = key(m.x, m.y, m.h);
      if (!seen.has(kk)) {
        seen.add(kk);
        queue.push([m.x, m.y, m.h]);
      }
    }
  }
  return seen;
}

/**
 * Levers pulled once everything reachable has been explored (pulling is permanent, so repeat
 * until no new lever becomes reachable), starting from those already pulled.
 */
export function pulledLevers(level: Level, sx: number, sy: number, already: ReadonlySet<number> = new Set()): Set<number> {
  const pulled = new Set(already);
  for (;;) {
    const r = flood(makeWorld(level, pulled), sx, sy, heightAt(level, sx, sy));
    const before = pulled.size;
    level.switches.forEach((sw, i) => {
      if (reaches(r, sw.x, sw.y)) pulled.add(i);
    });
    if (pulled.size === before) return pulled;
  }
}

/**
 * Set of "x,y,h" surfaces reachable from a start cell, under the jump design rules, pulling every
 * lever on the way (`already`: levers pulled before, e.g. on the way to a checkpoint).
 */
export function reachableFrom(level: Level, sx: number, sy: number, already: ReadonlySet<number> = new Set()): Set<string> {
  const pulled = pulledLevers(level, sx, sy, already);
  return flood(makeWorld(level, pulled), sx, sy, heightAt(level, sx, sy));
}

// --- Route time estimate (for par times). Deliberately optimistic: a lower bound for a good run.
const RUN_SPEED = 4.5; // CAT.runSpeed
const JUMP_EXTRA = 0.3; // take-off + air time beyond the ground distance
const BIG_JUMP_EXTRA = 0.3; // double jump / dash set-up
const BOUNCE_TIME = 1.3; // cushion bounce + double jump
const SCRATCH_TIME = 0.35; // open a crate
const LEVER_TIME = 2; // detour to a lever and back, on average
const BOSS_TIME = 20; // a good boss fight: three dive-and-scratch rounds

/** Seconds to make one move; platform-only surfaces add the average wait for the ride. */
function moveCost(level: Level, from: number, m: Move): number {
  if (m.kind === 'bounce') return BOUNCE_TIME;
  let t = m.k / RUN_SPEED;
  if (m.kind === 'jump') t += JUMP_EXTRA + (m.k > 3 || m.h - from >= 2 ? BIG_JUMP_EXTRA : 0);
  if (heightAt(level, m.x, m.y) !== m.h) {
    // Landing on a moving platform: wait about half its cycle (travel + 1 s dwell each end).
    const p = level.platforms.find((p) => p.z === m.h);
    if (p) {
      let len = 0;
      for (let i = 1; i < p.path.length; i++) len += Math.hypot(p.path[i]![0] - p.path[i - 1]![0], p.path[i]![1] - p.path[i - 1]![1]);
      t += len / p.speed + 1;
    }
  }
  return t;
}

/** Fastest time from one cell to every surface (Dijkstra over the moves). */
function timesFrom(w: World, surf: Map<string, number[]>, cushion: Set<string>, sx: number, sy: number, sh: number): Map<string, number> {
  const level = w.level;
  const dist = new Map<string, number>([[key(sx, sy, sh), 0]]);
  const open: [number, number, number, number][] = [[0, sx, sy, sh]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [d, x, y, h] = open.shift()!;
    if (d > (dist.get(key(x, y, h)) ?? Infinity)) continue;
    for (const m of moves(w, surf, cushion, x, y, h)) {
      const nd = d + moveCost(level, h, m);
      const kk = key(m.x, m.y, m.h);
      if (nd < (dist.get(kk) ?? Infinity)) {
        dist.set(kk, nd);
        open.push([nd, m.x, m.y, m.h]);
      }
    }
  }
  return dist;
}

/**
 * Optimistic time (s) for a good run: spawn → the fastest choice and order of `exit.requires`
 * fish → exit. Moves follow the jump rules; costs are ground distance at run speed plus
 * per-jump, bounce, crate and platform-wait overheads. Roombas are ignored.
 */
export function routeEstimate(level: Level): number {
  // Optimistic: levers count as already pulled, plus a detour to each one (LEVER_TIME).
  const w = makeWorld(level, pulledLevers(level, level.spawn.x, level.spawn.y));
  const surf = surfaces(w);
  const cushion = cushionSet(level);
  type Stop = { x: number; y: number; h: number; extra: number };
  const surfaceAt = (x: number, y: number) => heightAt(level, x, y);
  const fish: Stop[] = [
    ...level.fish.map((f) => ({ x: f.x, y: f.y, h: f.z ?? surfaceAt(f.x, f.y), extra: 0 })),
    ...level.breakables.filter((b) => b.contains === 'fish').map((b) => ({ x: b.x, y: b.y, h: surfaceAt(b.x, b.y), extra: SCRATCH_TIME })),
  ];
  const spawn: Stop = { x: level.spawn.x, y: level.spawn.y, h: surfaceAt(level.spawn.x, level.spawn.y), extra: 0 };
  const exit: Stop = { x: level.exit.x, y: level.exit.y, h: surfaceAt(level.exit.x, level.exit.y), extra: 0 };
  const stops = [spawn, ...fish, exit];
  const table = stops.map((s) => timesFrom(w, surf, cushion, s.x, s.y, s.h));
  const cost = (i: number, j: number) => (table[i]!.get(key(stops[j]!.x, stops[j]!.y, stops[j]!.h)) ?? Infinity) + stops[j]!.extra;
  const exitIdx = stops.length - 1;
  let best = Infinity;
  // Depth-first over orders of fish (n ≤ ~8), stopping once `requires` are collected.
  const go = (at: number, taken: number, count: number, t: number) => {
    if (t >= best) return;
    if (count === level.exit.requires) {
      best = Math.min(best, t + cost(at, exitIdx));
      return;
    }
    for (let i = 1; i <= fish.length; i++) if (!(taken & (1 << i))) go(i, taken | (1 << i), count + 1, t + cost(at, i));
  };
  go(0, 1, 0, 0);
  return best + level.switches.length * LEVER_TIME + (level.boss ? BOSS_TIME : 0);
}

/** True if some reachable surface is on cell (x, y). */
export const reaches = (set: Set<string>, x: number, y: number) => [...set].some((k) => k.startsWith(`${x},${y},`));

/** Par rule used for the shipped levels: 2 × estimate + 5 s, rounded up to 5 s. */
export const suggestedPar = (estimate: number): number => Math.ceil((2 * estimate + 5) / 5) * 5;
