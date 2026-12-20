import { bridgeViewMask } from '../core/lightBridges';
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

/**
 * Levers and pressure plates alike (plates count as pulled once reached: optimistic, the timer is
 * the player's problem).
 */
const allSwitches = (level: Level) => [...level.switches, ...level.plates];

/** Cells a tightrope passes over (ends included). */
export function ropeCells(r: { from: [number, number]; to: [number, number] }): [number, number][] {
  const [x0, y0] = r.from;
  const [x1, y1] = r.to;
  const out: [number, number][] = [];
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) out.push([x, y]);
  return out;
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
  views: Map<string, number>;
}

function makeWorld(level: Level, pulled: ReadonlySet<number> = new Set()): World {
  const raise = new Map<string, number>();
  allSwitches(level).forEach((sw, i) => {
    if (!pulled.has(i)) for (const [x, y] of sw.gate) raise.set(`${x},${y}`, GATE_BLOCKS);
  });
  const mud = new Set<string>();
  for (let y = 0; y < level.depth; y++) for (let x = 0; x < level.width; x++) if (level.materials[y]![x] === 'fango') mud.add(`${x},${y}`);
  return { level, pulled, h: (x, y) => heightAt(level, x, y) + (raise.get(`${x},${y}`) ?? 0), mud, views: bridgeViews(level) };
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
  for (const r of level.ropes) for (const [x, y] of ropeCells(r)) if (heightAt(level, x, y) < r.z) add(x, y, r.z);
  for (const b of level.lightBridges) for (const [x, y] of b.cells) add(x, y, b.z);
  allSwitches(level).forEach((sw, i) => {
    if (w.pulled.has(i)) for (const [x, y] of sw.bridge) add(x, y, sw.z ?? heightAt(level, sw.x, sw.y));
  });
  return out;
}

export type Move = { x: number; y: number; h: number; k: number; kind: 'walk' | 'jump' | 'bounce' | 'box' };

/**
 * Views in which each light- or shadow-bridge surface ("x,y,h") is solid, as a bit mask (bit v =
 * view v). A move goes straight from one bridge to another only if some view holds both
 * (turning in mid-air is not a rule).
 */
export function bridgeViews(level: Level): Map<string, number> {
  const out = new Map<string, number>();
  for (const b of level.lightBridges) for (const [x, y] of b.cells) out.set(key(x, y, b.z), bridgeViewMask(b));
  return out;
}

/** Every surface reachable in one move from (x, y, h), under the jump design rules. */
function moves(w: World, surf: Map<string, number[]>, cushion: Set<string>, x: number, y: number, h: number): Move[] {
  const out = rawMoves(w, surf, cushion, x, y, h);
  const from = w.views.get(key(x, y, h));
  // Cardboard boxes: standing in one (on the ground) comes out of the other.
  for (const bx of w.level.boxes)
    for (const [p, q] of [[bx.a, bx.b], [bx.b, bx.a]] as const)
      if (p[0] === x && p[1] === y && heightAt(w.level, x, y) === h) out.push({ x: q[0], y: q[1], h: heightAt(w.level, q[0], q[1]), k: 1, kind: 'box' });
  if (from === undefined) return out;
  return out.filter((m) => {
    const to = w.views.get(key(m.x, m.y, m.h));
    return to === undefined || (to & from) !== 0;
  });
}

function rawMoves(w: World, surf: Map<string, number[]>, cushion: Set<string>, x: number, y: number, h: number): Move[] {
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
  // Updraft: from inside its area the cat rises up to its `up` height, and lands up to 2 cells away.
  for (const wd of level.winds) {
    if (wd.up === undefined || x < wd.x || x >= wd.x + wd.w || y < wd.y || y >= wd.y + wd.d) continue;
    for (const [dx, dy] of DIRS)
      for (let k = 1; k <= 2; k++)
        for (const hb of at(x + dx * k, y + dy * k)) if (hb > h && hb <= wd.up) out.push({ x: x + dx * k, y: y + dy * k, h: hb, k, kind: 'bounce' });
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

function cushionSet(level: Level): Set<string> {
  const out = new Set(level.cushions.map((c) => key(c.x, c.y, heightAt(level, c.x, c.y))));
  // A moving mushroom can be bounced on anywhere along its path.
  for (const m of level.movingCushions)
    for (let i = 1; i < m.path.length; i++) {
      const [ax, ay] = m.path[i - 1]!;
      const [bx, by] = m.path[i]!;
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
      for (let k = 0; k <= n; k++) {
        const x = Math.round(ax + ((bx - ax) * k) / n);
        const y = Math.round(ay + ((by - ay) * k) / n);
        out.add(key(x, y, heightAt(level, x, y)));
      }
    }
  return out;
}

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
    allSwitches(level).forEach((sw, i) => {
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
const BOX_TIME = 0.6; // into a cardboard box and out of the other
const TURN_TIME = 0.6; // turning the view to light a bridge

/** Seconds to make one move; platform-only surfaces add the average wait for the ride. */
function moveCost(level: Level, from: number, m: Move, onBridge = false, toBridge = false): number {
  if (m.kind === 'bounce') return BOUNCE_TIME;
  if (m.kind === 'box') return BOX_TIME;
  let t = m.k / RUN_SPEED;
  if (toBridge && !onBridge) t += TURN_TIME;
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

/** Fastest time from one cell to every surface (Dijkstra over the moves), with the move that reached each. */
function timesFrom(w: World, surf: Map<string, number[]>, cushion: Set<string>, sx: number, sy: number, sh: number) {
  const level = w.level;
  const dist = new Map<string, number>([[key(sx, sy, sh), 0]]);
  const prev = new Map<string, { from: string; move: Move; fromH: number }>();
  const open: [number, number, number, number][] = [[0, sx, sy, sh]];
  while (open.length) {
    open.sort((a, b) => a[0] - b[0]);
    const [d, x, y, h] = open.shift()!;
    if (d > (dist.get(key(x, y, h)) ?? Infinity)) continue;
    for (const m of moves(w, surf, cushion, x, y, h)) {
      const nd = d + moveCost(level, h, m, w.views.has(key(x, y, h)), w.views.has(key(m.x, m.y, m.h)));
      const kk = key(m.x, m.y, m.h);
      if (nd < (dist.get(kk) ?? Infinity)) {
        dist.set(kk, nd);
        prev.set(kk, { from: key(x, y, h), move: m, fromH: h });
        open.push([nd, m.x, m.y, m.h]);
      }
    }
  }
  return { dist, prev };
}

/** A move of the optimal route, with the height it starts from. */
export interface RouteMove extends Move {
  fromH: number;
}

/**
 * Optimistic route for a good run: spawn → the fastest choice and order of `exit.requires` fish →
 * exit (dynamic programming over subsets of fish). Moves follow the jump rules; costs are ground
 * distance at run speed plus per-jump, bounce, crate and platform-wait overheads; levers add a
 * detour each, a boss its fight. Enemies are ignored.
 */
export function routeDetails(level: Level): { time: number; moves: RouteMove[] } {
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
  const table = stops.map((st) => timesFrom(w, surf, cushion, st.x, st.y, st.h));
  const stopKey = (j: number) => key(stops[j]!.x, stops[j]!.y, stops[j]!.h);
  const cost = (i: number, j: number) => (table[i]!.dist.get(stopKey(j)) ?? Infinity) + stops[j]!.extra;
  const n = fish.length;
  const exitIdx = stops.length - 1;
  const extra = allSwitches(level).length * LEVER_TIME + (level.boss ? BOSS_TIME : 0) + (level.tide ? level.tide.wet + 3 : 0);
  // dp[mask][i]: fastest way to have collected the fish in `mask`, standing on fish i (1-based stop).
  const size = 1 << n;
  const dp = new Float64Array(size * n).fill(Infinity);
  const from = new Int32Array(size * n).fill(-1);
  for (let i = 0; i < n; i++) dp[(1 << i) * n + i] = cost(0, i + 1);
  let best = level.exit.requires === 0 ? cost(0, exitIdx) : Infinity;
  let bestEnd = -1;
  let bestMask = 0;
  for (let mask = 1; mask < size; mask++) {
    let bits = 0;
    for (let m = mask; m; m &= m - 1) bits++;
    for (let i = 0; i < n; i++) {
      const d = dp[mask * n + i]!;
      if (!(mask & (1 << i)) || d === Infinity) continue;
      if (bits === level.exit.requires) {
        const t = d + cost(i + 1, exitIdx);
        if (t < best) {
          best = t;
          bestEnd = i;
          bestMask = mask;
        }
        continue;
      }
      for (let j = 0; j < n; j++) {
        if (mask & (1 << j)) continue;
        const nm = mask | (1 << j);
        const nd = d + cost(i + 1, j + 1);
        if (nd < dp[nm * n + j]!) {
          dp[nm * n + j] = nd;
          from[nm * n + j] = i;
        }
      }
    }
  }
  if (best === Infinity) return { time: Infinity, moves: [] };
  // Stops in order, then the moves between consecutive stops.
  const order: number[] = [exitIdx];
  for (let i = bestEnd, mask = bestMask; i >= 0; ) {
    order.unshift(i + 1);
    const p = from[mask * n + i]!;
    mask &= ~(1 << i);
    i = p;
  }
  order.unshift(0);
  const route: RouteMove[] = [];
  for (let k = 1; k < order.length; k++) {
    const { prev } = table[order[k - 1]!]!;
    const leg: RouteMove[] = [];
    for (let at = stopKey(order[k]!), step = prev.get(at); step; at = step.from, step = prev.get(at)) leg.unshift({ ...step.move, fromH: step.fromH });
    route.push(...leg);
  }
  return { time: best + extra, moves: route };
}

/** Optimistic time (s) for a good run: see routeDetails. */
export const routeEstimate = (level: Level): number => routeDetails(level).time;

/** Hardness of crossing a cell because of its mechanics (not counting the jump onto it). */
function cellHardness(level: Level, x: number, y: number, h: number): number {
  let hard = 0;
  if (level.crumbles.some((c) => c.x === x && c.y === y)) hard = Math.max(hard, 0.5);
  if (level.winds.some((w) => x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.d)) hard = Math.max(hard, 0.4);
  if (level.tide && heightAt(level, x, y) === 1 && h === 1) hard = Math.max(hard, 0.3);
  if (level.plates.some((p) => p.bridge.some(([bx, by]) => bx === x && by === y))) hard = Math.max(hard, 0.4);
  if (level.ropes.some((r) => r.z === h && ropeCells(r).some(([rx, ry]) => rx === x && ry === y)) && heightAt(level, x, y) < h) hard = Math.max(hard, 0.45);
  const m = level.materials[y]?.[x];
  if (heightAt(level, x, y) === h && m === 'ghiaccio') hard = Math.max(hard, 0.25);
  if (heightAt(level, x, y) === h && m === 'fango') hard = Math.max(hard, 0.2);
  if (heightAt(level, x, y) === h && m === 'tegole') hard = Math.max(hard, 0.2);
  if (heightAt(level, x, y) !== h && level.platforms.some((p) => p.z === h)) hard = Math.max(hard, 0.3);
  if (level.lightBridges.some((b) => b.z === h && b.cells.some(([bx, by]) => bx === x && by === y))) hard = Math.max(hard, 0.35);
  return hard;
}

/**
 * How hard the route is, independent of how long the level is:
 * - peak: the hardest single move, 0..1 (a jump's void cells over the rule's limit for its rise;
 *   a cushion bounce counts 0.7; crossing crumbling planks, wind, ice, mud or a raft counts a bit);
 * - density: total hardness of the route's moves per 10 s of route time;
 * - hardJumps: jumps at the limit (≥ 80% of the rule) or climbing +2.
 */
export function difficulty(level: Level): { peak: number; density: number; hardJumps: number } {
  const { time, moves: route } = routeDetails(level);
  let peak = 0;
  let sum = 0;
  let hardJumps = 0;
  for (const m of route) {
    let hard = 0;
    if (m.kind === 'bounce') hard = 0.7;
    else if (m.kind === 'jump') {
      const gap = m.k - 1;
      const lim = maxGap(m.h - m.fromH);
      hard = Math.max(gap / Math.max(1, lim), m.h - m.fromH >= 2 ? 0.8 : 0);
    }
    hard = Math.max(hard, cellHardness(level, m.x, m.y, m.h));
    peak = Math.max(peak, hard);
    sum += hard;
    if (hard >= 0.8) hardJumps++;
  }
  return { peak, density: Number.isFinite(time) && time > 0 ? (sum / time) * 10 : 0, hardJumps };
}

/** True if some reachable surface is on cell (x, y). */
export const reaches = (set: Set<string>, x: number, y: number) => [...set].some((k) => k.startsWith(`${x},${y},`));

/** Par rule used for the shipped levels: 2 × estimate + 5 s, rounded up to 5 s. */
export const suggestedPar = (estimate: number): number => Math.ceil((2 * estimate + 5) / 5) * 5;
