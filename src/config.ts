/**
 * GoatCounter site code for anonymous play statistics (systems/analytics.ts): the part before
 * ".goatcounter.com". Empty = statistics off.
 */
export const GOATCOUNTER_CODE = 'gattomiao';

export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;

/** Isometric tile footprint width in px (2:1 projection). */
export const TILE_W = 64;
/** Isometric tile footprint height in px. */
export const TILE_H = 32;
/** On-screen height in px of one unit of world z. */
export const TILE_Z = 32;

// --- Simulation (world units = tiles, time = seconds)
/** Fixed physics step. */
export const STEP = 1 / 120;
/** Max physics steps per rendered frame (avoids spiral of death after tab switch). */
export const MAX_STEPS_PER_FRAME = 8;

export const GRAVITY = 30;
export const MAX_FALL_SPEED = 18;
/** Falling below this z costs a life (outside the water, e.g. off the map edge). */
export const KILL_Z = -4;
/** Height of the water surface: open water is drawn at this z, and a falling cat stops here. */
export const WATER_Z = 0.2;

export const CAT = {
  radius: 0.22,
  height: 0.6,
  runSpeed: 4.5,
  groundAccel: 40,
  groundFriction: 40,
  airAccel: 22,
  airFriction: 4,
  /** Initial vz of the first jump: peak ≈ v²/2g ≈ 1.6 tiles. */
  jumpVelocity: 9.8,
  /** Initial vz of the air jump: peak ≈ 1.3 tiles. */
  doubleJumpVelocity: 8.8,
  /** Releasing jump while rising caps vz to this (variable jump height). */
  jumpReleaseVelocity: 3,
  coyoteTime: 0.1,
  jumpBufferTime: 0.1,
  /** Dash: ~2 tiles in a straight horizontal line, gravity suspended. */
  dashSpeed: 11,
  dashTime: 0.18,
  dashCooldown: 0.6,
  /** Scratch: hitbox in front of the cat, active for scratchTime. */
  scratchTime: 0.15,
  scratchCooldown: 0.35,
  scratchReach: 0.5,
  scratchHalfSize: 0.35,
  scratchHeight: 0.7,
} as const;

/**
 * Ground that changes how the cat runs (multipliers of CAT.groundAccel, groundFriction, runSpeed).
 * Jumps are unchanged, but a slow run means shorter long jumps: no gap take-offs from mud.
 */
export interface Surface {
  accel: number;
  friction: number;
  speed: number;
}
export const NORMAL_SURFACE: Surface = { accel: 1, friction: 1, speed: 1 };
export const SURFACES: Partial<Record<string, Surface>> = {
  ghiaccio: { accel: 0.18, friction: 0.05, speed: 1.15 },
  fango: { accel: 1, friction: 1.5, speed: 0.5 },
  // Roof tiles: slippery, though less than ice.
  tegole: { accel: 0.35, friction: 0.12, speed: 1.05 },
};

// --- Rules
export const START_LIVES = 7;
/** Seconds of invulnerability after a respawn. */
export const INVULN_TIME = 1.5;
/** Level keys in play order (public/levels/<key>.json). */
export const LEVELS = ['level1', 'level2', 'level3', 'level4', 'level5', 'level6', 'level7', 'level8', 'level9', 'level10', 'level11', 'level12', 'level13', 'level14', 'level15', 'level16', 'level17', 'level18',
  'level19', 'level20', 'level21', 'level22', 'level23', 'level24', 'level25', 'level26', 'level27',
  'level28', 'level29', 'level30', 'level31', 'level32', 'level33', 'level34', 'level35', 'level36',
  'level37', 'level38', 'level39', 'level40', 'level41', 'level42', 'level43', 'level44', 'level45'] as const;
/** Levels per world (the map shows one world at a time). */
export const WORLD_SIZE = 9;

/**
 * Secret levels (tools/build-secrets.mjs), one per world, opened from the album: each needs this
 * many paw prints. Not in LEVELS: no stars, bells or paw prints of their own, no next level.
 */
export const SECRET_LEVELS = [
  { key: 'secret1', prints: 15 },
  { key: 'secret2', prints: 40 },
  { key: 'secret3', prints: 65 },
  { key: 'secret4', prints: 90 },
  { key: 'secret5', prints: 115 },
] as const;
export const isSecretLevel = (key: string): boolean => SECRET_LEVELS.some((s) => s.key === key);
