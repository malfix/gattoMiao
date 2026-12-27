import type { BreakableDef, CellPoint, EnemyType, EntityPoint, LevelData, Material, Mood, PlateDef, PlatformDef, PowerKind, SwitchDef, WindDef } from '../level/schema';

/**
 * Level editor operations: pure edits of a LevelData (the JSON format of public/levels).
 * Every function mutates the level in place; the editor snapshots it for undo.
 */

/** localStorage keys: the level being edited, and the one handed to the game to play-test. */
export const EDITOR_KEY = 'gattoMiao.editorLevel';
export const PLAYTEST_KEY = 'gattoMiao.customLevel';
/** Level key the game uses for a play-tested level. */
export const CUSTOM_LEVEL = 'custom';

export type Level = Required<Omit<LevelData, 'tiles' | 'par' | 'bell' | 'mood' | 'boss' | 'movingCushions' | 'plates' | 'tide' | 'ropes' | 'lightBridges' | 'boxes' | 'vases' | 'powers' | 'friend'>> & {
  vases?: LevelData['vases'];
  powers?: LevelData['powers'];
  /** Kept from the shipped levels (not editable). */
  friend?: LevelData['friend'];
  ropes?: LevelData['ropes'];
  lightBridges?: LevelData['lightBridges'];
  boxes?: LevelData['boxes'];
  movingCushions?: LevelData['movingCushions'];
  plates?: LevelData['plates'];
  tide?: LevelData['tide'];
  tiles: (Material | null)[][];
  par?: number;
  bell?: EntityPoint;
  mood?: Mood;
  boss?: LevelData['boss'];
};

export function newLevel(w = 12, d = 10): Level {
  const heights = Array.from({ length: d }, (_, y) => Array.from({ length: w }, (_, x) => (x === 0 || y === 0 || x === w - 1 || y === d - 1 ? 0 : 1)));
  return {
    name: 'Nuovo livello',
    heights,
    tiles: heights.map((r) => r.map(() => null)),
    spawn: { x: 1, y: 1 },
    exit: { x: w - 2, y: d - 2, requires: 0 },
    fish: [],
    checkpoints: [],
    breakables: [],
    hazards: [],
    enemies: [],
    platforms: [],
    cushions: [],
    crumbles: [],
    switches: [],
    winds: [],
    hints: [],
    par: 30,
  };
}

/** Fills in every optional field of a level read from a file. */
export function normalize(raw: LevelData): Level {
  const d = raw.heights.length;
  const w = raw.heights[0]?.length ?? 0;
  const tiles = raw.tiles ?? Array.from({ length: d }, () => Array<Material | null>(w).fill(null));
  return {
    name: raw.name,
    heights: raw.heights.map((r) => [...r]),
    tiles: tiles.map((r) => [...r]),
    spawn: { ...raw.spawn },
    exit: { ...raw.exit },
    fish: (raw.fish ?? []).map((f) => ({ ...f })),
    checkpoints: (raw.checkpoints ?? []).map((c) => ({ ...c })),
    breakables: (raw.breakables ?? []).map((b) => ({ ...b })),
    hazards: (raw.hazards ?? []).map((h) => ({ ...h })),
    enemies: (raw.enemies ?? []).map((e) => ({ ...e, type: (e.type as string) === 'roomba' ? 'granchio' : e.type, path: e.path.map((p) => [...p] as [number, number]) })),
    platforms: (raw.platforms ?? []).map((p) => ({ ...p, path: p.path.map((q) => [...q] as [number, number]) })),
    cushions: (raw.cushions ?? []).map((c) => ({ ...c })),
    crumbles: (raw.crumbles ?? []).map((c) => ({ ...c })),
    switches: (raw.switches ?? []).map((s) => ({ ...s, bridge: (s.bridge ?? []).map((c) => [...c] as [number, number]), gate: (s.gate ?? []).map((c) => [...c] as [number, number]) })),
    winds: (raw.winds ?? []).map((wd) => ({ ...wd })),
    hints: [...(raw.hints ?? [])],
    ...(raw.par !== undefined ? { par: raw.par } : {}),
    ...(raw.bell ? { bell: { ...raw.bell } } : {}),
    ...(raw.mood ? { mood: raw.mood } : {}),
    ...(raw.boss ? { boss: { ...raw.boss } } : {}),
    // World 2 mechanics: kept as they are (not editable in the editor yet).
    ...(raw.movingCushions ? { movingCushions: structuredClone(raw.movingCushions) } : {}),
    ...(raw.plates ? { plates: structuredClone(raw.plates) } : {}),
    ...(raw.tide ? { tide: { ...raw.tide } } : {}),
    ...(raw.ropes ? { ropes: structuredClone(raw.ropes) } : {}),
    ...(raw.lightBridges ? { lightBridges: structuredClone(raw.lightBridges) } : {}),
    ...(raw.boxes ? { boxes: structuredClone(raw.boxes) } : {}),
    ...(raw.vases ? { vases: structuredClone(raw.vases) } : {}),
    ...(raw.powers ? { powers: structuredClone(raw.powers) } : {}),
    ...(raw.friend ? { friend: structuredClone(raw.friend) } : {}),
  };
}

/** The level as written to a file: empty lists and an all-default tiles grid left out. */
export function toJSON(l: Level): LevelData {
  const out: Record<string, unknown> = { name: l.name };
  if (l.par !== undefined) out.par = l.par;
  if (l.mood) out.mood = l.mood;
  out.heights = l.heights;
  if (l.tiles.some((r) => r.some((m) => m !== null))) out.tiles = l.tiles;
  out.spawn = l.spawn;
  out.exit = l.exit;
  for (const k of ['fish', 'checkpoints', 'breakables', 'hazards', 'enemies', 'platforms', 'cushions'] as const) if (l[k].length) out[k] = l[k];
  if (l.bell) out.bell = l.bell;
  if (l.boss) out.boss = l.boss;
  for (const k of ['crumbles', 'switches', 'winds'] as const) if (l[k].length) out[k] = l[k];
  if (l.movingCushions?.length) out.movingCushions = l.movingCushions;
  if (l.plates?.length) out.plates = l.plates;
  if (l.tide) out.tide = l.tide;
  if (l.ropes?.length) out.ropes = l.ropes;
  if (l.lightBridges?.length) out.lightBridges = l.lightBridges;
  if (l.boxes?.length) out.boxes = l.boxes;
  if (l.vases?.length) out.vases = l.vases;
  if (l.powers?.length) out.powers = l.powers;
  if (l.friend) out.friend = l.friend;
  if (l.hints.length) out.hints = l.hints;
  return out as unknown as LevelData;
}

export const width = (l: Level) => l.heights[0]?.length ?? 0;
export const depth = (l: Level) => l.heights.length;
const inside = (l: Level, x: number, y: number) => x >= 0 && y >= 0 && x < width(l) && y < depth(l);
const at = (p: CellPoint, x: number, y: number) => p.x === x && p.y === y;
const cellAt = (c: readonly [number, number], x: number, y: number) => c[0] === x && c[1] === y;

/** Resizes the map, keeping the top-left corner; entities left outside are dropped. */
export function resize(l: Level, w: number, d: number): void {
  w = Math.max(2, Math.min(48, Math.round(w)));
  d = Math.max(2, Math.min(48, Math.round(d)));
  l.heights = Array.from({ length: d }, (_, y) => Array.from({ length: w }, (_, x) => l.heights[y]?.[x] ?? 0));
  l.tiles = Array.from({ length: d }, (_, y) => Array.from({ length: w }, (_, x) => l.tiles[y]?.[x] ?? null));
  const ok = (p: CellPoint) => p.x < w && p.y < d;
  const okC = (c: readonly [number, number]) => c[0] < w && c[1] < d;
  if (!ok(l.spawn)) l.spawn = { x: 0, y: 0 };
  if (!ok(l.exit)) l.exit = { ...l.exit, x: w - 1, y: d - 1 };
  if (l.bell && !ok(l.bell)) delete l.bell;
  if (l.boss && !ok(l.boss)) delete l.boss;
  l.fish = l.fish.filter(ok);
  l.checkpoints = l.checkpoints.filter(ok);
  l.breakables = l.breakables.filter(ok);
  l.hazards = l.hazards.filter(ok);
  l.cushions = l.cushions.filter(ok);
  l.crumbles = l.crumbles.filter(ok);
  if (l.vases) l.vases = l.vases.filter(ok);
  if (l.powers) l.powers = l.powers.filter((p) => ok(p) && (p.cells ?? []).every(okC));
  if (l.friend && !(ok(l.friend) && (!l.friend.at || okC(l.friend.at)))) delete l.friend;
  l.enemies = l.enemies.filter((e) => e.path.every(okC));
  l.platforms = l.platforms.filter((p) => p.path.every(okC));
  l.switches = l.switches.filter(ok).map((s) => ({ ...s, bridge: s.bridge.filter(okC), gate: s.gate.filter(okC) }));
  l.winds = l.winds.filter(ok).map((wd) => ({ ...wd, w: Math.min(wd.w, w - wd.x), d: Math.min(wd.d, d - wd.y) }));
}

export function setHeight(l: Level, x: number, y: number, h: number): void {
  if (!inside(l, x, y)) return;
  l.heights[y]![x] = Math.max(0, Math.min(9, Math.round(h)));
}

export function setMaterial(l: Level, x: number, y: number, m: Material | null): void {
  if (inside(l, x, y)) l.tiles[y]![x] = m;
}

/** Point entities that occupy a whole cell (one per cell): toggled by clicking. */
export type CellKind = 'fish' | 'checkpoint' | 'crate' | 'crateFish' | 'spikes' | 'mud' | 'cushion' | 'crumble' | 'vase' | TimedPower;
/** Powers placed with a click (the yarn ball needs its cells: addYarn). */
type TimedPower = Exclude<PowerKind, 'gomitolo'>;

/** Places a point entity on a cell, or removes it if that cell already has one of that kind. `z` for void cells. */
export function toggle(l: Level, kind: CellKind, x: number, y: number, z?: number): void {
  if (!inside(l, x, y)) return;
  const void_ = l.heights[y]![x] === 0;
  const withZ = <T extends CellPoint>(p: T): T & { z?: number } => (void_ && z !== undefined ? { ...p, z } : p);
  const flip = <T extends CellPoint>(list: T[], make: () => T): T[] => (list.some((p) => at(p, x, y)) ? list.filter((p) => !at(p, x, y)) : [...list, make()]);
  switch (kind) {
    case 'fish':
      l.fish = flip(l.fish, () => withZ({ x, y }));
      return;
    case 'checkpoint':
      l.checkpoints = flip(l.checkpoints, () => ({ x, y }));
      return;
    case 'crate':
    case 'crateFish': {
      const contains = kind === 'crateFish' ? 'fish' : null;
      const old = l.breakables.find((b) => at(b, x, y));
      l.breakables = l.breakables.filter((b) => !at(b, x, y));
      if (!old || old.contains !== contains) l.breakables.push({ x, y, contains } as BreakableDef);
      return;
    }
    case 'spikes':
    case 'mud': {
      const type = kind === 'spikes' ? 'spikes' : 'water';
      const old = l.hazards.find((h) => at(h, x, y));
      l.hazards = l.hazards.filter((h) => !at(h, x, y));
      if (!old || old.type !== type) l.hazards.push({ x, y, type });
      return;
    }
    case 'cushion':
      l.cushions = flip(l.cushions, () => ({ x, y }));
      return;
    case 'crumble':
      l.crumbles = flip(l.crumbles, () => withZ({ x, y }));
      return;
    case 'vase':
      if (!void_) l.vases = flip(l.vases ?? [], () => ({ x, y }));
      return;
    case 'erba':
    case 'piuma':
    case 'lucciola':
    case 'ombra': {
      if (void_) return;
      const old = l.powers?.find((p) => at(p, x, y));
      l.powers = (l.powers ?? []).filter((p) => !at(p, x, y));
      if (old?.kind !== kind) l.powers.push({ x, y, kind });
      return;
    }
  }
}

export function setSpawn(l: Level, x: number, y: number): void {
  if (inside(l, x, y)) l.spawn = { x, y };
}
export function setExit(l: Level, x: number, y: number): void {
  if (inside(l, x, y)) l.exit = { ...l.exit, x, y };
}
/** Places the seagull boss's arena centre here, or removes the boss if it is already here. */
export function toggleBoss(l: Level, x: number, y: number): void {
  if (!inside(l, x, y) || l.heights[y]![x] === 0) return;
  if (l.boss && at(l.boss, x, y)) delete l.boss;
  else l.boss = { x, y, radius: l.boss?.radius ?? 3 };
}

/** Moves the level's single bell here, or removes it if it is already here. `z` for void cells. */
export function toggleBell(l: Level, x: number, y: number, z?: number): void {
  if (!inside(l, x, y)) return;
  if (l.bell && at(l.bell, x, y)) delete l.bell;
  else l.bell = l.heights[y]![x] === 0 && z !== undefined ? { x, y, z } : { x, y };
}

export function addEnemy(l: Level, type: EnemyType, path: [number, number][], speed: number): void {
  if (path.length >= 2) l.enemies.push({ type, path, speed });
}
export function addPlatform(l: Level, def: PlatformDef): void {
  if (def.path.length >= 2) l.platforms.push(def);
}

/** Index of the lever on a cell, or -1. */
/** Levers (stay pulled) or pressure plates (timed): same editing, different lists. */
export type SwitchKind = 'switches' | 'plates';
const switchList = (l: Level, kind: SwitchKind): SwitchDef[] => (kind === 'plates' ? (l.plates ??= []) : l.switches);

export const leverAt = (l: Level, x: number, y: number, kind: SwitchKind = 'switches') => switchList(l, kind).findIndex((s) => at(s, x, y));

/** Adds a lever, or a pressure plate lasting `time` s, on a land cell (or returns the one already there). */
export function addLever(l: Level, x: number, y: number, kind: SwitchKind = 'switches', time = 5): number {
  if (!inside(l, x, y) || l.heights[y]![x] === 0) return -1;
  const i = leverAt(l, x, y, kind);
  if (i >= 0) return i;
  const list = switchList(l, kind);
  list.push(kind === 'plates' ? ({ x, y, bridge: [], gate: [], time } as PlateDef) : ({ x, y, bridge: [], gate: [] } as SwitchDef));
  return list.length - 1;
}

/** Adds or removes a cell controlled by a lever or plate: water cells are bridge, land cells gate. */
export function toggleLeverCell(l: Level, i: number, x: number, y: number, kind: SwitchKind = 'switches'): void {
  const s = switchList(l, kind)[i];
  if (!s || !inside(l, x, y) || at(s, x, y)) return;
  const key = l.heights[y]![x] === 0 ? 'bridge' : 'gate';
  s[key] = s[key].some((c) => cellAt(c, x, y)) ? s[key].filter((c) => !cellAt(c, x, y)) : [...s[key], [x, y]];
}

/** A wind area dragged from (x0, y0) to (x1, y1); with `up` it is an updraft lifting to that height. */
export function addWind(l: Level, x0: number, y0: number, x1: number, y1: number, dir: [number, number], strength: number, on: number, off: number, up?: number, smoke = false): void {
  const x = Math.max(0, Math.min(x0, x1));
  const y = Math.max(0, Math.min(y0, y1));
  const w = Math.min(width(l), Math.max(x0, x1) + 1) - x;
  const d = Math.min(depth(l), Math.max(y0, y1) + 1) - y;
  if (w <= 0 || d <= 0) return;
  if (up !== undefined) l.winds.push({ x, y, w, d, dx: 0, dy: 0, strength: 1, on, off, up, ...(smoke ? { smoke: true } : {}) } as WindDef);
  else l.winds.push({ x, y, w, d, dx: dir[0], dy: dir[1], strength, on, off } as WindDef);
}

/** A tightrope between two cells of a row or column (ignored otherwise), at height z. */
export function addRope(l: Level, from: [number, number], to: [number, number], z: number): boolean {
  if ((from[0] !== to[0] && from[1] !== to[1]) || (from[0] === to[0] && from[1] === to[1])) return false;
  (l.ropes ??= []).push({ from, to, z: Math.max(1, Math.round(z)) });
  return true;
}

/**
 * A light bridge over the cells from `from` to `to` (same row or column, ends included), at height z,
 * lit in view `view` (0..3), or a shadow bridge solid in every view but that one. Ignored if the ends are not on one line.
 */
export function addLightBridge(l: Level, from: [number, number], to: [number, number], z: number, view: number, shadow = false): boolean {
  if (from[0] !== to[0] && from[1] !== to[1]) return false;
  const cells: [number, number][] = [];
  for (let x = Math.min(from[0], to[0]); x <= Math.max(from[0], to[0]); x++) for (let y = Math.min(from[1], to[1]); y <= Math.max(from[1], to[1]); y++) cells.push([x, y]);
  const bridge: NonNullable<Level['lightBridges']>[number] = { cells, z: Math.max(1, Math.round(z)), view: ((Math.round(view) % 4) + 4) % 4 };
  if (shadow) bridge.shadow = true;
  (l.lightBridges ??= []).push(bridge);
  return true;
}

/** A yarn ball on `from` that rolls straight to `to`, bridging every lower cell on the way. */
export function addYarn(l: Level, from: [number, number], to: [number, number]): boolean {
  const base = l.heights[from[1]]?.[from[0]] ?? 0;
  if (base === 0 || (from[0] !== to[0]) === (from[1] !== to[1])) return false;
  const [dx, dy] = [Math.sign(to[0] - from[0]), Math.sign(to[1] - from[1])];
  const cells: [number, number][] = [];
  for (let x = from[0] + dx, y = from[1] + dy; ; x += dx, y += dy) {
    const h = l.heights[y]?.[x];
    if (h === undefined || h > base) break;
    if (h < base) cells.push([x, y]);
    if (x === to[0] && y === to[1]) break;
  }
  if (!cells.length) return false;
  l.powers = [...(l.powers ?? []).filter((p) => !at(p, from[0], from[1])), { x: from[0], y: from[1], kind: 'gomitolo', cells }];
  return true;
}

/** Two cardboard boxes linked to each other. */
export function addBoxPair(l: Level, a: [number, number], b: [number, number]): boolean {
  if (a[0] === b[0] && a[1] === b[1]) return false;
  (l.boxes ??= []).push({ a, b });
  return true;
}

export function addMovingCushion(l: Level, path: [number, number][], speed: number): void {
  if (path.length >= 2) (l.movingCushions ??= []).push({ path, speed });
}

/** Turns the tide on (seconds dry / flooded) or off (null). */
export function setTide(l: Level, tide: { dry: number; wet: number } | null): void {
  if (tide) l.tide = { dry: Math.max(0.5, tide.dry), wet: Math.max(0.5, tide.wet) };
  else delete l.tide;
}

/** True if a polyline through cell centres passes over cell (x, y). */
export function pathCrosses(path: readonly (readonly [number, number])[], x: number, y: number): boolean {
  for (let i = 0; i < path.length; i++) {
    const [ax, ay] = path[i]!;
    const [bx, by] = path[Math.min(i + 1, path.length - 1)]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 4));
    for (let k = 0; k <= n; k++)
      if (Math.floor(ax + ((bx - ax) * k) / n + 0.5) === x && Math.floor(ay + ((by - ay) * k) / n + 0.5) === y) return true;
  }
  return false;
}

/** Removes everything on a cell except terrain, spawn and exit (paths through it, levers, winds covering it...). */
export function eraseAt(l: Level, x: number, y: number): void {
  const not = (p: CellPoint) => !at(p, x, y);
  if (l.bell && !not(l.bell)) delete l.bell;
  if (l.boss && !not(l.boss)) delete l.boss;
  l.fish = l.fish.filter(not);
  l.checkpoints = l.checkpoints.filter(not);
  l.breakables = l.breakables.filter(not);
  l.hazards = l.hazards.filter(not);
  l.cushions = l.cushions.filter(not);
  l.crumbles = l.crumbles.filter(not);
  l.enemies = l.enemies.filter((e) => !pathCrosses(e.path, x, y));
  l.platforms = l.platforms.filter((p) => !pathCrosses(p.path, x, y));
  l.switches = l.switches.filter(not).map((s) => ({ ...s, bridge: s.bridge.filter((c) => !cellAt(c, x, y)), gate: s.gate.filter((c) => !cellAt(c, x, y)) }));
  if (l.plates) l.plates = l.plates.filter(not).map((s) => ({ ...s, bridge: s.bridge.filter((c) => !cellAt(c, x, y)), gate: s.gate.filter((c) => !cellAt(c, x, y)) }));
  if (l.movingCushions) l.movingCushions = l.movingCushions.filter((m) => !pathCrosses(m.path, x, y));
  if (l.ropes) l.ropes = l.ropes.filter((r) => !pathCrosses([r.from, r.to], x, y));
  if (l.lightBridges) l.lightBridges = l.lightBridges.filter((b) => !b.cells.some((c) => cellAt(c, x, y)));
  if (l.vases) l.vases = l.vases.filter(not);
  if (l.powers) l.powers = l.powers.filter((p) => not(p) && !p.cells?.some((c) => cellAt(c, x, y)));
  if (l.friend && (!not(l.friend) || (l.friend.at && cellAt(l.friend.at, x, y)))) delete l.friend;
  if (l.boxes) l.boxes = l.boxes.filter((b) => !cellAt(b.a, x, y) && !cellAt(b.b, x, y));
  l.winds = l.winds.filter((w) => !(x >= w.x && x < w.x + w.w && y >= w.y && y < w.y + w.d));
}

/** Fish in the level (loose + in crates): the most the exit may require. */
export const fishCount = (l: Level) => l.fish.length + l.breakables.filter((b) => b.contains === 'fish').length;
