/** Which drawing of the cat to show, chosen from its physical state. Pure: no Phaser. */

import { vecToView } from './iso';

export type PoseName = 'idle' | 'blink' | 'run' | 'jump' | 'fall' | 'dash' | 'scratch' | 'sit' | 'sleep' | 'climb';

/** Frames per pose; every frame is a separate generated texture. */
export const POSE_FRAMES: Record<PoseName, number> = {
  idle: 2,
  blink: 1,
  run: 4,
  jump: 1,
  fall: 1,
  dash: 1,
  scratch: 1,
  sit: 2,
  sleep: 2,
  climb: 1,
};

export interface PoseInput {
  grounded: boolean;
  /** Vertical speed, tiles/s (positive = rising). */
  vz: number;
  /** Horizontal speed, tiles/s. */
  speed: number;
  dashing: boolean;
  scratching: boolean;
  /** Horizontal distance travelled on the ground so far (drives the run cycle). */
  runDistance: number;
  /** Seconds since the scene started (drives idle and blinking). */
  time: number;
  /** Seconds standing still on the ground, doing nothing (0 when omitted). */
  idleTime?: number;
}

export interface Pose {
  name: PoseName;
  frame: number;
}

/** Ground distance per run frame, tiles: 4 frames ≈ one stride of ~0.9 tiles. */
export const RUN_STRIDE = 0.22;
/** Below this ground speed the cat stands. */
export const RUN_MIN_SPEED = 0.4;
/** Rising faster than this shows the jump drawing, otherwise the fall one. */
const JUMP_MIN_VZ = 1;
const IDLE_FRAME_TIME = 0.55;
/** Standing still this long, the cat sits down; then curls up and naps. */
export const SIT_AFTER = 4;
export const SLEEP_AFTER = 10;
/** Sit: tail swish frame time; sleep: breathing frame time. */
const SIT_FRAME_TIME = 0.8;
const SLEEP_FRAME_TIME = 1.2;
const BLINK_PERIOD = 3.3;
const BLINK_TIME = 0.13;

/**
 * Drawn views of the cat. The other three of the eight screen directions are mirror images:
 * side ↔ facing left, front34 ↔ down-left, back34 ↔ up-left.
 */
export type CatViewName = 'side' | 'front34' | 'front' | 'back34' | 'back';
export const CAT_VIEWS: readonly CatViewName[] = ['side', 'front34', 'front', 'back34', 'back'];

export interface ViewChoice {
  view: CatViewName;
  /** Mirror horizontally (the drawings face right). */
  flip: boolean;
}

/** Screen octants clockwise from "right" (screen y grows downwards). */
const OCTANTS: ViewChoice[] = [
  { view: 'side', flip: false }, // →
  { view: 'front34', flip: false }, // ↘
  { view: 'front', flip: false }, // ↓
  { view: 'front34', flip: true }, // ↙
  { view: 'side', flip: true }, // ←
  { view: 'back34', flip: true }, // ↖
  { view: 'back', flip: false }, // ↑
  { view: 'back34', flip: false }, // ↗
];

/**
 * Which drawing shows a world-space facing direction. The facing is projected to the screen
 * (iso 2:1: x - y across, (x + y) / 2 down) and snapped to the nearest of eight directions,
 * so the 8 movement directions of the controls map one-to-one onto the drawings.
 */
export function viewFor(facingX: number, facingY: number): ViewChoice {
  // The view may be rotated: project the facing as it shows on screen.
  const f = vecToView(facingX, facingY);
  const sx = f.x - f.y;
  const sy = (f.x + f.y) / 2;
  if (Math.abs(sx) < 1e-9 && Math.abs(sy) < 1e-9) return OCTANTS[0]!;
  const a = Math.atan2(sy, sx);
  const i = ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
  return OCTANTS[i]!;
}

export function choosePose(s: PoseInput): Pose {
  if (s.scratching) return { name: 'scratch', frame: 0 };
  if (s.dashing) return { name: 'dash', frame: 0 };
  if (!s.grounded) return { name: s.vz > JUMP_MIN_VZ ? 'jump' : 'fall', frame: 0 };
  if (s.speed > RUN_MIN_SPEED) return { name: 'run', frame: Math.floor(s.runDistance / RUN_STRIDE) % POSE_FRAMES.run };
  const idle = s.idleTime ?? 0;
  if (idle >= SLEEP_AFTER) return { name: 'sleep', frame: Math.floor(idle / SLEEP_FRAME_TIME) % POSE_FRAMES.sleep };
  if (idle >= SIT_AFTER) {
    if (s.time % BLINK_PERIOD < BLINK_TIME) return { name: 'blink', frame: 0 };
    return { name: 'sit', frame: Math.floor(idle / SIT_FRAME_TIME) % POSE_FRAMES.sit };
  }
  if (s.time % BLINK_PERIOD < BLINK_TIME) return { name: 'blink', frame: 0 };
  return { name: 'idle', frame: Math.floor(s.time / IDLE_FRAME_TIME) % POSE_FRAMES.idle };
}
