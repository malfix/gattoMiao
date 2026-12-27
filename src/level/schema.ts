/** Surface materials (the top block of a column). Visual, except ghiaccio (slippery) and fango (slow): see SURFACES in config. */
export const MATERIALS = ['prato', 'fiorito', 'erbaalta', 'sentiero', 'ciottoli', 'ghiaia', 'sabbia', 'roccia', 'muschio', 'lastre', 'assi', 'ghiaccio', 'fango', 'foglie', 'tegole'] as const;
export type Material = (typeof MATERIALS)[number];

export interface CellPoint {
  x: number;
  y: number;
}

export interface EntityPoint extends CellPoint {
  /** Height the entity sits at; defaults to the cell surface. */
  z?: number;
}

export interface ExitDef extends CellPoint {
  requires: number;
}

export interface BreakableDef extends EntityPoint {
  contains: 'fish' | null;
}

export type HazardType = 'spikes' | 'water';
export interface HazardDef extends CellPoint {
  type: HazardType;
}

/** Enemy look; all patrol their path the same way and die to one scratch. */
export const ENEMY_TYPES = ['granchio', 'riccio', 'rana', 'gatto'] as const;
export type EnemyType = (typeof ENEMY_TYPES)[number];

export interface EnemyDef {
  /** In level files "roomba" (the old name) is still accepted and read as "granchio". */
  type: EnemyType;
  path: [number, number][];
  speed: number;
}

export interface PlatformDef {
  w: number;
  d: number;
  z: number;
  path: [number, number][];
  speed: number;
}

/** Wooden planks that shake when stood on, then fall (and come back a while later). Top at z (default: the cell surface). */
export type CrumbleDef = EntityPoint;

/**
 * Lever on a cell: one scratch pulls it for good. Then a plank bridge rises out of the water on
 * the `bridge` cells (top at `z`, default the lever's cell height) and the palisades on the
 * `gate` cells sink into the ground.
 */
export interface SwitchDef extends CellPoint {
  bridge: [number, number][];
  z?: number;
  gate: [number, number][];
}

/**
 * Gusty wind over the w×d cells from (x, y): pushes the cat at `strength` tiles/s along (dx, dy)
 * for `on` seconds, then rests `off` seconds (off 0 = always blowing).
 */
export interface WindDef extends CellPoint {
  w: number;
  d: number;
  dx: number;
  dy: number;
  strength: number;
  on: number;
  off: number;
  /** Updraft: lifts the cat up to this height (dx, dy may then be 0). */
  up?: number;
  /** Drawn as chimney smoke instead of leaves. */
  smoke?: boolean;
}

/** A tightrope from one cell to another along a row or column, walkable at height z. */
export interface RopeDef {
  from: [number, number];
  to: [number, number];
  z: number;
}

/**
 * Bridge of lantern light: solid on `cells` (top at z) only while the view is turned to `view`
 * (quarter turns clockwise from the authored view, 0..3). In other views only its outline shows.
 */
export interface LightBridgeDef {
  cells: [number, number][];
  z: number;
  view: number;
  /**
   * Shadow bridge (world 5): the other way round, solid in every view except `view`, where the
   * lantern light dissolves it.
   */
  shadow?: boolean;
}

/** Two cardboard boxes: stepping into one (on the ground) brings the cat out of the other. */
export interface BoxPairDef {
  a: [number, number];
  b: [number, number];
}

/** A bouncy mushroom that travels along a path of cells (flat ground, like enemies). */
export interface MovingCushionDef {
  path: [number, number][];
  speed: number;
}

/**
 * Pressure plate: standing on it raises the `bridge` planks and sinks the `gate` palisades for
 * `time` seconds, then everything goes back (a lever that does not stay pulled).
 */
export interface PlateDef extends SwitchDef {
  time: number;
}

/** Tide: every cell of height 1 floods for `wet` seconds after `dry` seconds above water (with 1.5 s rise and fall). */
export interface TideDef {
  dry: number;
  wet: number;
}

/** Light of the level: a colour wash over the whole scene (none = plain daylight). */
export const MOODS = ['alba', 'tramonto', 'nuvole', 'gelo', 'autunno', 'sera', 'lanterne'] as const;
export type Mood = (typeof MOODS)[number];

/** Boss bird: the seagull (world 1), the crow (worlds 2 and 3), the owl (world 4). */
export const BOSS_KINDS = ['gabbiano', 'corvo', 'gufo'] as const;
export type BossKind = (typeof BOSS_KINDS)[number];

/** Level file as authored (public/levels/*.json). Array fields are optional there. */
/** What lies on the ground waiting for the cat (core/powers.ts): one kind per world. */
export const POWER_KINDS = ['erba', 'gomitolo', 'piuma', 'lucciola', 'ombra'] as const;
export type PowerKind = (typeof POWER_KINDS)[number];
export interface PowerDef extends CellPoint {
  kind: PowerKind;
  /** Yarn ball only: the cells it rolls over, in order, at the height of its own cell. */
  cells?: [number, number][];
}

/** A vase to push around and off ledges (core/vases.ts). */
export interface VaseDef extends CellPoint {
  /** Holds what the level's friend has lost. */
  contains?: 'oggetto';
}

/** Lost things (and their drawings, render/lifeArt.ts). */
export const LOST_THINGS = ['topolino', 'sciarpa', 'stella', 'cuscino', 'lanterna'] as const;
export type LostThing = (typeof LOST_THINGS)[number];

/** A cat to meet, with a small request (core/friends.ts): a meow, a lost thing, `n` enemies out of the way. */
export interface FriendDef extends CellPoint {
  id: string;
  want: 'miao' | 'oggetto' | 'nemici';
  n?: number;
  thing?: LostThing;
  /** Where the lost thing is, unless a vase holds it. */
  at?: [number, number];
}

export interface LevelData {
  /** Vases, powers and a friend are extras: a level must be playable without them. */
  vases?: VaseDef[];
  powers?: PowerDef[];
  friend?: FriendDef;
  name: string;
  /** heights[y][x]: column height of cell (x, y). 0 = water (falling in costs a life). */
  heights: number[][];
  /** tiles[y][x]: material per cell; null/missing = default per height. */
  tiles?: (Material | null)[][] | null;
  spawn: CellPoint;
  exit: ExitDef;
  fish?: EntityPoint[];
  checkpoints?: CellPoint[];
  breakables?: BreakableDef[];
  hazards?: HazardDef[];
  enemies?: EnemyDef[];
  platforms?: PlatformDef[];
  /** Bouncy cushions on top of a cell: landing on one throws the cat up (higher with jump held). */
  cushions?: CellPoint[];
  /** Seagull boss circling over the arena centred on this cell (radius in tiles, default 3). The exit opens only once it is beaten. */
  boss?: CellPoint & { radius?: number; kind?: BossKind };
  /** Secret golden bell (one per level, optional): collected bells unlock extra cat breeds. */
  bell?: EntityPoint;
  crumbles?: CrumbleDef[];
  switches?: SwitchDef[];
  movingCushions?: MovingCushionDef[];
  ropes?: RopeDef[];
  lightBridges?: LightBridgeDef[];
  boxes?: BoxPairDef[];
  plates?: PlateDef[];
  tide?: TideDef;
  winds?: WindDef[];
  /** Tutorial tips shown one after another when the level starts. */
  hints?: string[];
  /** Target time in seconds for the time star; omitted = no time star. */
  par?: number;
  mood?: Mood;
}
