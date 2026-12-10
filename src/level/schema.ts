export const MATERIALS = ['floor', 'wood', 'carpet', 'tile', 'shelf'] as const;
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

export interface EnemyDef {
  type: 'roomba';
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
  /** heights[y][x]: column height of cell (x, y). 0 = void. */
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
