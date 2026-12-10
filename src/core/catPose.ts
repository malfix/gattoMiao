/** Which drawing of the cat to show, chosen from its physical state. Pure: no Phaser. */

export type PoseName = 'idle' | 'blink' | 'run' | 'jump' | 'fall' | 'dash' | 'scratch';

/** Frames per pose; every frame is a separate generated texture. */
export const POSE_FRAMES: Record<PoseName, number> = {
  idle: 2,
  blink: 1,
  run: 4,
  jump: 1,
  fall: 1,
  dash: 1,
  scratch: 1,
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
const BLINK_PERIOD = 3.3;
const BLINK_TIME = 0.13;

export function choosePose(s: PoseInput): Pose {
  if (s.scratching) return { name: 'scratch', frame: 0 };
  if (s.dashing) return { name: 'dash', frame: 0 };
  if (!s.grounded) return { name: s.vz > JUMP_MIN_VZ ? 'jump' : 'fall', frame: 0 };
  if (s.speed > RUN_MIN_SPEED) return { name: 'run', frame: Math.floor(s.runDistance / RUN_STRIDE) % POSE_FRAMES.run };
  if (s.time % BLINK_PERIOD < BLINK_TIME) return { name: 'blink', frame: 0 };
  return { name: 'idle', frame: Math.floor(s.time / IDLE_FRAME_TIME) % POSE_FRAMES.idle };
}
