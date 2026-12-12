import { maxGap, reachableFrom, reaches, routeEstimate, suggestedPar } from '../level/graph';
import { parseLevel } from '../level/loader';
import type { LevelData, Material, Mood } from '../level/schema';

/**
 * Daily challenge: a level generated from the date, the same for everyone that day. A chain of
 * islands joined by jumps that follow the level rules (graph.maxGap, with a cell to spare), with
 * planks over the widest gaps, a mushroom now and then for a big climb, fish, a crab or two, a
 * checkpoint halfway. Every candidate is checked with the reachability rules; the first valid one
 * of the day's seeds is the level.
 */

/** Today's date as YYYY-MM-DD (local time). */
export function todayKey(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Small fast seeded PRNG (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

interface Island {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
}

const THEMES: { low: Material; high: Material; mood?: Mood; name: [string, string] }[] = [
  { low: 'prato', high: 'roccia', name: ['Prati del giorno', 'Meadows of the day'] },
  { low: 'foglie', high: 'muschio', mood: 'autunno', name: ['Bosco del giorno', 'Wood of the day'] },
  { low: 'sabbia', high: 'lastre', mood: 'alba', name: ['Spiagge del giorno', 'Beaches of the day'] },
  { low: 'ghiaccio', high: 'roccia', mood: 'gelo', name: ['Ghiacci del giorno', 'Ice of the day'] },
  { low: 'sentiero', high: 'ciottoli', mood: 'tramonto', name: ['Sentieri del giorno', 'Paths of the day'] },
];

/** One attempt from a seed; may be unbeatable (checked by generateDaily). */
function attempt(seed: number): LevelData {
  const r = rng(seed);
  const int = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const theme = THEMES[int(0, THEMES.length - 1)]!;
  const count = int(6, 8);
  const islands: Island[] = [];
  const crumbles: { x: number; y: number; z: number }[] = [];
  const cushions: { x: number; y: number }[] = [];
  let cur: Island = { x: 1, y: int(2, 5), w: int(3, 5), d: int(3, 5), h: 1 };
  islands.push(cur);
  for (let i = 1; i < count; i++) {
    // Mostly eastwards, sometimes southwards, so the map stays compact.
    const south = r() < 0.3;
    const roll = r();
    // Kind of link: a normal jump, a plank causeway over a wide gap, or a mushroom climb (+3/+4).
    const kind = roll < 0.15 ? 'planks' : roll < 0.27 && cur.h <= 3 ? 'mushroom' : 'jump';
    let dh = kind === 'mushroom' ? int(3, 4) : int(-2, 1);
    if (kind === 'jump' && r() < 0.15 && cur.h + 2 <= 6) dh = 2;
    const h = Math.max(1, Math.min(7, cur.h + dh));
    const realDh = h - cur.h;
    const gap = kind === 'planks' ? int(7, 9) : kind === 'mushroom' ? 1 : int(1, Math.max(1, maxGap(realDh) - 1));
    const w = int(3, 5);
    const d = int(3, 5);
    let next: Island;
    if (!south) {
      // Rows overlapping by at least 2 so the jump goes straight along x.
      const y = Math.max(0, cur.y + int(-(d - 2), cur.d - 2));
      next = { x: cur.x + cur.w + gap, y, w, d, h };
      if (kind === 'planks') for (let k = 1; k <= gap; k++) crumbles.push({ x: cur.x + cur.w - 1 + k, y: Math.max(cur.y, y), z: cur.h });
      if (kind === 'mushroom') cushions.push({ x: cur.x + cur.w - 1, y: Math.max(cur.y, y) });
    } else {
      const x = Math.max(0, cur.x + int(-(w - 2), cur.w - 2));
      next = { x, y: cur.y + cur.d + gap, w, d, h };
      if (kind === 'planks') for (let k = 1; k <= gap; k++) crumbles.push({ x: Math.max(cur.x, x), y: cur.y + cur.d - 1 + k, z: cur.h });
      if (kind === 'mushroom') cushions.push({ x: Math.max(cur.x, x), y: cur.y + cur.d - 1 });
    }
    islands.push(next);
    cur = next;
  }
  const W = Math.max(...islands.map((i) => i.x + i.w)) + 1;
  const D = Math.max(...islands.map((i) => i.y + i.d)) + 1;
  const heights = Array.from({ length: D }, () => Array<number>(W).fill(0));
  const tiles: (Material | null)[][] = Array.from({ length: D }, () => Array<Material | null>(W).fill(null));
  for (const isl of islands)
    for (let y = isl.y; y < isl.y + isl.d; y++)
      for (let x = isl.x; x < isl.x + isl.w; x++) {
        heights[y]![x] = Math.max(heights[y]![x]!, isl.h);
        tiles[y]![x] = isl.h >= 3 ? theme.high : theme.low;
      }
  // Fish: one or two per island after the first; a crab on some of the bigger ones.
  const fish: { x: number; y: number }[] = [];
  const enemies: LevelData['enemies'] = [];
  const centre = (i: Island) => ({ x: i.x + Math.floor(i.w / 2), y: i.y + Math.floor(i.d / 2) });
  islands.slice(1, -1).forEach((isl) => {
    fish.push({ x: isl.x + int(0, isl.w - 1), y: isl.y + int(0, isl.d - 1) });
    if (isl.w >= 4 && r() < 0.5) fish.push({ x: isl.x + isl.w - 1, y: isl.y });
    if (isl.w >= 5 && isl.d >= 4 && r() < 0.4) enemies.push({ type: 'granchio', path: [[isl.x, isl.y + isl.d - 1], [isl.x + isl.w - 1, isl.y + isl.d - 1]], speed: 1.3 });
  });
  const first = islands[0]!;
  const last = islands[islands.length - 1]!;
  const mid = islands[Math.floor(islands.length / 2)]!;
  const uniq = (list: { x: number; y: number }[]) => list.filter((p, i) => list.findIndex((q) => q.x === p.x && q.y === p.y) === i);
  const taken = new Set([...crumbles, ...cushions].map((p) => `${p.x},${p.y}`));
  const freeFish = uniq(fish).filter((p) => !taken.has(`${p.x},${p.y}`) && heights[p.y]![p.x]! > 0);
  return {
    name: theme.name[0],
    ...(theme.mood ? { mood: theme.mood } : {}),
    heights,
    tiles,
    spawn: { x: first.x, y: first.y + Math.floor(first.d / 2) },
    exit: { ...centre(last), requires: Math.max(1, freeFish.length - 1) },
    fish: freeFish,
    checkpoints: [centre(mid)],
    enemies: enemies.filter((e) => !e.path.some(([x, y]) => taken.has(`${x},${y}`))),
    cushions: uniq(cushions),
    crumbles,
  };
}

/** The daily level for a date (YYYY-MM-DD): the first of the day's seeds that is valid and beatable. */
export function generateDaily(date: string): LevelData {
  const base = hash(`gattoMiao-${date}`);
  for (let k = 0; k < 200; k++) {
    const raw = attempt(base + k * 7919);
    try {
      const lv = parseLevel({ ...raw, par: 60 });
      const r = reachableFrom(lv, lv.spawn.x, lv.spawn.y);
      if (!reaches(r, lv.exit.x, lv.exit.y) || lv.fish.some((f) => !reaches(r, f.x, f.y))) continue;
      const cp = lv.checkpoints[0]!;
      const rc = reachableFrom(lv, cp.x, cp.y);
      if (!reaches(rc, lv.exit.x, lv.exit.y)) continue;
      return { ...raw, par: suggestedPar(routeEstimate(lv)) };
    } catch {
      continue;
    }
  }
  throw new Error(`no daily level for ${date}`);
}

/** English name of a daily level (the Italian one is in the data). */
export function dailyNameEn(itName: string): string {
  return THEMES.find((t) => t.name[0] === itName)?.name[1] ?? itName;
}
