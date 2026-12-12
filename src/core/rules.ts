import { LEVELS, START_LIVES } from '../config';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Persists across levels for one playthrough. */
export interface RunState {
  lives: number;
  /** Fish collected in completed levels (score). */
  totalFish: number;
  /** Level the run started from: Game Over restarts there. */
  startLevel: string;
}

/** Per-level progress. */
export interface LevelState {
  fish: number;
  required: number;
  /** Where the cat respawns. */
  checkpoint: Vec3;
  checkpointId: number;
  complete: boolean;
  /** A boss still stands between the cat and the exit. */
  bossAlive: boolean;
}

export const newRun = (startLevel: string = LEVELS[0]): RunState => ({ lives: START_LIVES, totalFish: 0, startLevel });

export function newLevelState(required: number, spawn: Vec3, boss = false): LevelState {
  return { fish: 0, required, checkpoint: { ...spawn }, checkpointId: -1, complete: false, bossAlive: boss };
}

export const isExitOpen = (s: LevelState) => s.fish >= s.required && !s.bossAlive;

/** The boss is beaten. Returns true if that just opened the exit. */
export function defeatBoss(s: LevelState): boolean {
  const was = isExitOpen(s);
  s.bossAlive = false;
  return !was && isExitOpen(s);
}

/** Adds a fish. Returns true if this fish just opened the exit. */
export function collectFish(s: LevelState): boolean {
  const wasOpen = isExitOpen(s);
  s.fish++;
  return !wasOpen && isExitOpen(s);
}

/** Sets the respawn point. Returns true if it changed (newly activated). */
export function activateCheckpoint(s: LevelState, id: number, at: Vec3): boolean {
  if (s.checkpointId === id) return false;
  s.checkpointId = id;
  s.checkpoint = { ...at };
  return true;
}

/** Costs one life. */
export function loseLife(run: RunState): 'respawn' | 'game-over' {
  run.lives = Math.max(0, run.lives - 1);
  return run.lives === 0 ? 'game-over' : 'respawn';
}

/** Tries to finish the level through the exit. Returns true if completed now. */
export function tryExit(s: LevelState, run: RunState): boolean {
  if (s.complete || !isExitOpen(s)) return false;
  s.complete = true;
  run.totalFish += s.fish;
  return true;
}

/** Next level key, or null when the run is won. */
export function nextLevel<T extends string>(levels: readonly T[], current: string): T | null {
  const i = levels.indexOf(current as T);
  return i >= 0 && i + 1 < levels.length ? levels[i + 1]! : null;
}
