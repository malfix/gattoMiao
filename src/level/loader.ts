import {
  ENEMY_TYPES,
  MATERIALS,
  MOODS,
  type Mood,
  type BreakableDef,
  type CellPoint,
  type EnemyDef,
  type EnemyType,
  type EntityPoint,
  type ExitDef,
  type HazardDef,
  type LevelData,
  type Material,
  type PlatformDef,
  type CrumbleDef,
  type SwitchDef,
  type WindDef,
  type MovingCushionDef,
  type PlateDef,
  type TideDef,
  type RopeDef,
  type LightBridgeDef,
  type BoxPairDef,
  type BossKind,
  type VaseDef,
  type PowerDef,
  type FriendDef,
  LOST_THINGS,
  POWER_KINDS,
  BOSS_KINDS,
} from './schema';
import { isFriendId } from '../core/friends';

export class LevelError extends Error {
  constructor(
    public readonly levelName: string,
    public readonly problems: string[],
  ) {
    super(`Invalid level "${levelName}":\n- ${problems.join('\n- ')}`);
    this.name = 'LevelError';
  }
}

/** Validated, normalized level: all arrays present, dimensions known. */
export interface Level {
  name: string;
  /** Cells along x (columns). */
  width: number;
  /** Cells along y (rows). */
  depth: number;
  heights: number[][];
  materials: Material[][];
  spawn: CellPoint;
  exit: ExitDef;
  fish: EntityPoint[];
  checkpoints: CellPoint[];
  breakables: BreakableDef[];
  hazards: HazardDef[];
  enemies: EnemyDef[];
  platforms: PlatformDef[];
  cushions: CellPoint[];
  bell: EntityPoint | null;
  boss: { x: number; y: number; radius: number; kind: BossKind } | null;
  crumbles: CrumbleDef[];
  switches: SwitchDef[];
  winds: WindDef[];
  movingCushions: MovingCushionDef[];
  ropes: RopeDef[];
  lightBridges: LightBridgeDef[];
  boxes: BoxPairDef[];
  plates: PlateDef[];
  tide: TideDef | null;
  vases: VaseDef[];
  powers: PowerDef[];
  friend: FriendDef | null;
  hints: string[];
  /** Target time in seconds for the time star, if any. */
  par: number | null;
  mood: Mood | null;
}

/** Every fish in the level: loose ones plus those inside breakables. */
export const fishTotal = (level: Pick<Level, 'fish' | 'breakables'>): number =>
  level.fish.length + level.breakables.filter((b) => b.contains === 'fish').length;

/** Column height at cell (cx, cy); 0 outside the map. */
export function heightAt(level: Level, cx: number, cy: number): number {
  return level.heights[cy]?.[cx] ?? 0;
}

/** Indoor material names of older level files, read as their outdoor counterparts. */
const LEGACY_MATERIALS: Record<string, Material> = { floor: 'prato', carpet: 'fiorito', wood: 'assi', tile: 'ciottoli', shelf: 'roccia' };

function defaultMaterial(h: number): Material {
  return h <= 1 ? 'prato' : 'roccia';
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);

/** Parses and validates raw JSON into a Level. Throws LevelError listing every problem found. */
export function parseLevel(raw: unknown): Level {
  const problems: string[] = [];
  const fail = (msg: string) => problems.push(msg);

  if (!isObj(raw)) throw new LevelError('?', ['level must be a JSON object']);
  const name = typeof raw.name === 'string' && raw.name ? raw.name : '?';
  if (name === '?') fail('name: required non-empty string');

  // --- heights
  const heights: number[][] = [];
  let width = 0;
  if (!Array.isArray(raw.heights) || raw.heights.length === 0) {
    fail('heights: required non-empty 2D array');
  } else {
    raw.heights.forEach((row: unknown, y: number) => {
      if (!Array.isArray(row)) return void fail(`heights[${y}]: must be an array`);
      if (y === 0) width = row.length;
      else if (row.length !== width)
        fail(`heights[${y}]: has ${row.length} cells, expected ${width} (rows must be equal length)`);
      row.forEach((h: unknown, x: number) => {
        if (!isInt(h) || h < 0) fail(`heights[${y}][${x}]: must be an integer >= 0, got ${JSON.stringify(h)}`);
      });
      heights.push(row.map((h: unknown) => (isInt(h) && h >= 0 ? h : 0)));
    });
    if (width === 0) fail('heights: rows must not be empty');
  }
  const depth = heights.length;
  const inBounds = (p: CellPoint) => p.x >= 0 && p.y >= 0 && p.x < width && p.y < depth;
  const h = (x: number, y: number) => heights[y]?.[x] ?? 0;

  // --- tiles
  const materials: Material[][] = heights.map((row) => row.map(defaultMaterial));
  if (raw.tiles != null) {
    if (!Array.isArray(raw.tiles) || raw.tiles.length !== depth) {
      fail(`tiles: must be a 2D array with ${depth} rows matching heights`);
    } else {
      raw.tiles.forEach((row: unknown, y: number) => {
        if (!Array.isArray(row) || row.length !== width)
          return void fail(`tiles[${y}]: must have ${width} cells matching heights`);
        row.forEach((m: unknown, x: number) => {
          if (m == null) return;
          const known = typeof m === 'string' ? (LEGACY_MATERIALS[m] ?? m) : m;
          if (!(MATERIALS as readonly unknown[]).includes(known))
            fail(`tiles[${y}][${x}]: unknown material ${JSON.stringify(m)} (allowed: ${MATERIALS.join(', ')})`);
          else materials[y]![x] = known as Material;
        });
      });
    }
  }

  // --- points
  const cell = (v: unknown, path: string, opts: { solid?: boolean } = {}): CellPoint | null => {
    if (!isObj(v) || !isInt(v.x) || !isInt(v.y)) {
      fail(`${path}: must be { x: int, y: int }`);
      return null;
    }
    const p = { x: v.x, y: v.y };
    if (width && depth && !inBounds(p)) fail(`${path}: (${p.x},${p.y}) is outside the ${width}x${depth} map`);
    else if (opts.solid && h(p.x, p.y) === 0) fail(`${path}: (${p.x},${p.y}) is over void (height 0)`);
    return p;
  };
  const optZ = (v: Record<string, unknown>, path: string): number | undefined => {
    if (v.z === undefined) return undefined;
    if (!isNum(v.z) || v.z < 0) fail(`${path}.z: must be a number >= 0`);
    return isNum(v.z) ? v.z : undefined;
  };
  const list = (key: string): unknown[] => {
    const v = raw[key];
    if (v === undefined) return [];
    if (!Array.isArray(v)) {
      fail(`${key}: must be an array`);
      return [];
    }
    return v;
  };
  const path = (v: unknown, where: string): [number, number][] => {
    if (!Array.isArray(v) || v.length < 2) {
      fail(`${where}.path: needs at least 2 waypoints [x, y]`);
      return [];
    }
    return v.flatMap((wp: unknown, i: number) => {
      if (!Array.isArray(wp) || wp.length !== 2 || !isNum(wp[0]) || !isNum(wp[1])) {
        fail(`${where}.path[${i}]: must be [x, y]`);
        return [];
      }
      const [x, y] = wp as [number, number];
      if (width && depth && (x < 0 || y < 0 || x >= width || y >= depth))
        fail(`${where}.path[${i}]: (${x},${y}) is outside the map`);
      return [[x, y] as [number, number]];
    });
  };
  const speed = (v: Record<string, unknown>, where: string): number => {
    if (!isNum(v.speed) || v.speed <= 0) fail(`${where}.speed: must be a number > 0`);
    return isNum(v.speed) ? v.speed : 1;
  };

  const spawn = cell(raw.spawn, 'spawn', { solid: true }) ?? { x: 0, y: 0 };

  let exit: ExitDef = { x: 0, y: 0, requires: 0 };
  const exitCell = cell(raw.exit, 'exit', { solid: true });
  if (exitCell && isObj(raw.exit)) {
    const req = raw.exit.requires;
    if (!isInt(req) || req < 0) fail('exit.requires: must be an integer >= 0');
    exit = { ...exitCell, requires: isInt(req) ? req : 0 };
  }

  const fish: EntityPoint[] = list('fish').flatMap((v, i) => {
    const p = cell(v, `fish[${i}]`);
    if (!p || !isObj(v)) return [];
    const z = optZ(v, `fish[${i}]`);
    if (z === undefined && h(p.x, p.y) === 0) fail(`fish[${i}]: over void needs an explicit z`);
    return [z === undefined ? p : { ...p, z }];
  });

  const checkpoints = list('checkpoints').flatMap((v, i) => {
    const p = cell(v, `checkpoints[${i}]`, { solid: true });
    return p ? [p] : [];
  });

  const breakables: BreakableDef[] = list('breakables').flatMap((v, i) => {
    const p = cell(v, `breakables[${i}]`, { solid: true });
    if (!p || !isObj(v)) return [];
    const c = v.contains ?? null;
    if (c !== null && c !== 'fish') fail(`breakables[${i}].contains: must be "fish" or null`);
    const z = optZ(v, `breakables[${i}]`);
    const b: BreakableDef = { ...p, contains: c === 'fish' ? 'fish' : null };
    if (z !== undefined) b.z = z;
    return [b];
  });

  const hazards: HazardDef[] = list('hazards').flatMap((v, i) => {
    const p = cell(v, `hazards[${i}]`, { solid: true });
    if (!p || !isObj(v)) return [];
    if (v.type !== 'spikes' && v.type !== 'water')
      return void fail(`hazards[${i}].type: must be "spikes" or "water"`), [];
    return [{ ...p, type: v.type }];
  });

  const cushions: CellPoint[] = list('cushions').flatMap((v, i) => {
    const p = cell(v, `cushions[${i}]`, { solid: true });
    return p ? [p] : [];
  });

  const enemies: EnemyDef[] = list('enemies').flatMap((v, i) => {
    const where = `enemies[${i}]`;
    if (!isObj(v)) return void fail(`${where}: must be an object`), [];
    const type: EnemyType | null =
      v.type === 'roomba' ? 'granchio' : (ENEMY_TYPES as readonly unknown[]).includes(v.type) ? (v.type as EnemyType) : null;
    if (!type) fail(`${where}.type: must be one of ${ENEMY_TYPES.join(', ')}`);
    return [{ type: type ?? 'granchio', path: path(v.path, where), speed: speed(v, where) }];
  });

  const platforms: PlatformDef[] = list('platforms').flatMap((v, i) => {
    const where = `platforms[${i}]`;
    if (!isObj(v)) return void fail(`${where}: must be an object`), [];
    for (const k of ['w', 'd'] as const)
      if (!isNum(v[k]) || v[k] <= 0) fail(`${where}.${k}: must be a number > 0`);
    if (!isNum(v.z) || v.z < 0) fail(`${where}.z: must be a number >= 0`);
    return [
      {
        w: isNum(v.w) ? v.w : 1,
        d: isNum(v.d) ? v.d : 1,
        z: isNum(v.z) ? v.z : 0,
        path: path(v.path, where),
        speed: speed(v, where),
      },
    ];
  });

  let bell: EntityPoint | null = null;
  if (raw.bell !== undefined) {
    const p = cell(raw.bell, 'bell');
    if (p && isObj(raw.bell)) {
      const z = optZ(raw.bell, 'bell');
      if (z === undefined && h(p.x, p.y) === 0) fail('bell: over void needs an explicit z');
      bell = z === undefined ? p : { ...p, z };
    }
  }

  let boss: Level['boss'] = null;
  if (raw.boss !== undefined) {
    const p = cell(raw.boss, 'boss', { solid: true });
    if (p && isObj(raw.boss)) {
      const r = raw.boss.radius ?? 3;
      if (!isNum(r) || r <= 0) fail('boss.radius: must be a number > 0');
      const kind = raw.boss.kind ?? 'gabbiano';
      const known = (BOSS_KINDS as readonly unknown[]).includes(kind);
      if (!known) fail(`boss.kind: must be one of ${BOSS_KINDS.join(', ')}`);
      boss = { ...p, radius: isNum(r) && r > 0 ? r : 3, kind: known ? (kind as BossKind) : 'gabbiano' };
    }
  }

  const crumbles: CrumbleDef[] = list('crumbles').flatMap((v, i) => {
    const p = cell(v, `crumbles[${i}]`);
    if (!p || !isObj(v)) return [];
    const z = optZ(v, `crumbles[${i}]`);
    if (z === undefined && h(p.x, p.y) === 0) fail(`crumbles[${i}]: over void needs an explicit z`);
    return [z === undefined ? p : { ...p, z }];
  });

  const cells = (v: unknown, where: string): [number, number][] => {
    if (v === undefined) return [];
    if (!Array.isArray(v)) return void fail(`${where}: must be an array of [x, y]`), [];
    return v.flatMap((c: unknown, i: number) => {
      if (!Array.isArray(c) || c.length !== 2 || !isInt(c[0]) || !isInt(c[1])) return void fail(`${where}[${i}]: must be [x, y] (integers)`), [];
      const [x, y] = c as [number, number];
      if (width && depth && !inBounds({ x, y })) fail(`${where}[${i}]: (${x},${y}) is outside the map`);
      return [[x, y] as [number, number]];
    });
  };

  const switches: SwitchDef[] = list('switches').flatMap((v, i) => {
    const where = `switches[${i}]`;
    const p = cell(v, where, { solid: true });
    if (!p || !isObj(v)) return [];
    const bridge = cells(v.bridge, `${where}.bridge`);
    const gate = cells(v.gate, `${where}.gate`);
    if (!bridge.length && !gate.length) fail(`${where}: needs bridge and/or gate cells`);
    for (const [x, y] of gate) if (h(x, y) === 0) fail(`${where}.gate: (${x},${y}) is over void (height 0)`);
    const z = optZ(v, where);
    const sw: SwitchDef = { ...p, bridge, gate };
    if (z !== undefined) sw.z = z;
    return [sw];
  });

  const winds: WindDef[] = list('winds').flatMap((v, i) => {
    const where = `winds[${i}]`;
    const p = cell(v, where);
    if (!p || !isObj(v)) return [];
    for (const k of ['w', 'd'] as const) if (!isInt(v[k]) || (v[k] as number) <= 0) fail(`${where}.${k}: must be an integer > 0`);
    const up = v.up;
    if (up !== undefined && (!isNum(up) || up <= 0)) fail(`${where}.up: must be a height > 0`);
    if (!isNum(v.dx) || !isNum(v.dy) || (Math.hypot(v.dx, v.dy) === 0 && up === undefined)) fail(`${where}: dx, dy must be numbers, not both 0`);
    if (!isNum(v.strength) || v.strength <= 0) fail(`${where}.strength: must be a number > 0`);
    for (const k of ['on', 'off'] as const) if (v[k] !== undefined && (!isNum(v[k]) || (v[k] as number) < 0)) fail(`${where}.${k}: must be a number >= 0`);
    const dx = isNum(v.dx) ? v.dx : 1;
    const dy = isNum(v.dy) ? v.dy : 0;
    const len = Math.hypot(dx, dy) || 1;
    return [
      {
        ...(isNum(up) && up > 0 ? { up } : {}),
        ...(v.smoke === true ? { smoke: true } : {}),
        ...p,
        w: isInt(v.w) ? v.w : 1,
        d: isInt(v.d) ? v.d : 1,
        dx: dx / len,
        dy: dy / len,
        strength: isNum(v.strength) ? v.strength : 1,
        on: isNum(v.on) ? v.on : 2,
        off: isNum(v.off) ? v.off : 0,
      },
    ];
  });

  const movingCushions: MovingCushionDef[] = list('movingCushions').flatMap((v, i) => {
    const where = `movingCushions[${i}]`;
    if (!isObj(v)) return void fail(`${where}: must be an object`), [];
    return [{ path: path(v.path, where), speed: speed(v, where) }];
  });

  const ropes: RopeDef[] = list('ropes').flatMap((v, i) => {
    const where = `ropes[${i}]`;
    if (!isObj(v)) return void fail(`${where}: must be an object`), [];
    const [from, to] = [cells([v.from], `${where}.from`)[0], cells([v.to], `${where}.to`)[0]];
    if (!from || !to) return [];
    if (from[0] !== to[0] && from[1] !== to[1]) fail(`${where}: must run along a row or a column`);
    if (!isNum(v.z) || v.z <= 0) fail(`${where}.z: must be a height > 0`);
    return [{ from, to, z: isNum(v.z) ? v.z : 1 }];
  });

  const lightBridges: LightBridgeDef[] = list('lightBridges').flatMap((v, i) => {
    const where = `lightBridges[${i}]`;
    if (!isObj(v)) return void fail(`${where}: must be an object`), [];
    const cs = cells(v.cells, `${where}.cells`);
    if (!cs.length) fail(`${where}.cells: needs at least one [x, y]`);
    if (!isNum(v.z) || v.z <= 0) fail(`${where}.z: must be a height > 0`);
    if (!isInt(v.view) || v.view < 0 || v.view > 3) fail(`${where}.view: must be 0, 1, 2 or 3 (quarter turns clockwise)`);
    const z = isNum(v.z) ? v.z : 1;
    for (const [x, y] of cs) if (h(x, y) >= z) fail(`${where}.cells: (${x},${y}) terrain reaches the bridge (height ${h(x, y)} >= z ${z})`);
    if (v.shadow !== undefined && typeof v.shadow !== 'boolean') fail(`${where}.shadow: must be true or false`);
    const out: LightBridgeDef = { cells: cs, z, view: isInt(v.view) ? ((v.view % 4) + 4) % 4 : 0 };
    if (v.shadow === true) out.shadow = true;
    return [out];
  });

  const boxes: BoxPairDef[] = list('boxes').flatMap((v, i) => {
    const where = `boxes[${i}]`;
    if (!isObj(v)) return void fail(`${where}: must be an object`), [];
    const [a, b] = [cells([v.a], `${where}.a`)[0], cells([v.b], `${where}.b`)[0]];
    if (!a || !b) return [];
    for (const [x, y] of [a, b]) if (h(x, y) === 0) fail(`${where}: (${x},${y}) is over void (height 0)`);
    if (a[0] === b[0] && a[1] === b[1]) fail(`${where}: a and b must be different cells`);
    return [{ a, b }];
  });

  const plates: PlateDef[] = list('plates').flatMap((v, i) => {
    const where = `plates[${i}]`;
    const p = cell(v, where, { solid: true });
    if (!p || !isObj(v)) return [];
    const bridge = cells(v.bridge, `${where}.bridge`);
    const gate = cells(v.gate, `${where}.gate`);
    if (!bridge.length && !gate.length) fail(`${where}: needs bridge and/or gate cells`);
    for (const [x, y] of gate) if (h(x, y) === 0) fail(`${where}.gate: (${x},${y}) is over void (height 0)`);
    if (!isNum(v.time) || v.time <= 0) fail(`${where}.time: must be seconds > 0`);
    const z = optZ(v, where);
    const pl: PlateDef = { ...p, bridge, gate, time: isNum(v.time) ? v.time : 5 };
    if (z !== undefined) pl.z = z;
    return [pl];
  });

  let tide: TideDef | null = null;
  if (raw.tide !== undefined) {
    const td = raw.tide;
    if (!isObj(td) || !isNum(td.dry) || !isNum(td.wet) || td.dry <= 0 || td.wet <= 0) fail('tide: must be { dry: seconds > 0, wet: seconds > 0 }');
    else tide = { dry: td.dry, wet: td.wet };
  }

  const vases: VaseDef[] = list('vases').flatMap((v, i) => {
    const p = cell(v, `vases[${i}]`, { solid: true });
    if (!p || !isObj(v)) return [];
    if (v.contains !== undefined && v.contains !== 'oggetto') fail(`vases[${i}].contains: must be "oggetto" or left out`);
    return [v.contains === 'oggetto' ? { ...p, contains: 'oggetto' } : p];
  });

  const powers: PowerDef[] = list('powers').flatMap((v, i): PowerDef[] => {
    const where = `powers[${i}]`;
    const p = cell(v, where, { solid: true });
    if (!p || !isObj(v)) return [];
    const kind = POWER_KINDS.find((k) => k === v.kind);
    if (!kind) return void fail(`${where}.kind: must be one of ${POWER_KINDS.join(', ')}`), [];
    if (kind !== 'gomitolo') return [{ ...p, kind }];
    const cs = cells(v.cells, `${where}.cells`);
    if (!cs.length) fail(`${where}.cells: a yarn ball needs the cells it rolls over`);
    for (const [x, y] of cs) if (h(x, y) >= h(p.x, p.y)) fail(`${where}.cells: (${x},${y}) terrain reaches the yarn`);
    return [{ ...p, kind, cells: cs }];
  });

  let friend: FriendDef | null = null;
  if (raw.friend !== undefined) {
    const v = raw.friend;
    const p = cell(v, 'friend', { solid: true });
    if (p && isObj(v)) {
      const want = (['miao', 'oggetto', 'nemici'] as const).find((w) => w === v.want);
      const thing = LOST_THINGS.find((x) => x === v.thing);
      const at = v.at === undefined ? undefined : cells([v.at], 'friend.at')[0];
      if (!isFriendId(v.id)) fail('friend.id: unknown friend');
      if (!want) fail('friend.want: must be miao, oggetto or nemici');
      if (want === 'oggetto' && !thing) fail(`friend.thing: must be one of ${LOST_THINGS.join(', ')}`);
      if (want === 'oggetto' && !at && !vases.some((x) => x.contains)) fail('friend.at: say where the lost thing is, or put it in a vase');
      if (v.n !== undefined && (!isInt(v.n) || v.n < 1)) fail('friend.n: must be an integer > 0');
      if (want === 'nemici' && (isInt(v.n) ? v.n : 1) > enemies.length) fail('friend.n: more enemies than the level has');
      friend = { ...p, id: String(v.id), want: want ?? 'miao' };
      if (isInt(v.n)) friend.n = v.n;
      if (thing) friend.thing = thing;
      if (at) friend.at = at;
    }
  }

  const hints = list('hints').flatMap((v, i) => {
    if (typeof v !== 'string') return void fail(`hints[${i}]: must be a string`), [];
    return [v];
  });

  let par: number | null = null;
  if (raw.par !== undefined) {
    if (typeof raw.par === 'number' && Number.isFinite(raw.par) && raw.par > 0) par = raw.par;
    else fail('par: must be a positive number of seconds');
  }

  let mood: Mood | null = null;
  if (raw.mood !== undefined) {
    if ((MOODS as readonly unknown[]).includes(raw.mood)) mood = raw.mood as Mood;
    else fail(`mood: must be one of ${MOODS.join(', ')}`);
  }

  const total = fishTotal({ fish, breakables });
  if (exit.requires > total) fail(`exit.requires: needs ${exit.requires} fish but the level only has ${total}`);

  if (problems.length) throw new LevelError(name, problems);
  return { name, width, depth, heights, materials, spawn, exit, fish, checkpoints, breakables, hazards, enemies, platforms, cushions, bell, boss, crumbles, switches, winds, movingCushions, ropes, lightBridges, boxes, plates, tide, vases, powers, friend, hints, par, mood };
}

export type { LevelData };
