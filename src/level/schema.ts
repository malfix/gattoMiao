/** Surface materials (the top block of a column); purely visual. */
export const MATERIALS = ['prato', 'fiorito', 'erbaalta', 'sentiero', 'ciottoli', 'ghiaia', 'sabbia', 'roccia', 'muschio', 'lastre', 'assi'] as const;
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
export const ENEMY_TYPES = ['granchio', 'riccio', 'rana'] as const;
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

/** Level file as authored (public/levels/*.json). Array fields are optional there. */
export interface LevelData {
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
  /** Tutorial tips shown one after another when the level starts. */
  hints?: string[];
  /** Target time in seconds for the time star; omitted = no time star. */
  par?: number;
}
