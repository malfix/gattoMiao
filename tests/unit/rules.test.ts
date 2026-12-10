import { describe, expect, it } from 'vitest';
import { LEVELS, START_LIVES } from '../../src/config';
import {
  activateCheckpoint,
  collectFish,
  isExitOpen,
  loseLife,
  newLevelState,
  newRun,
  nextLevel,
  tryExit,
} from '../../src/core/rules';

const spawn = { x: 1.5, y: 1.5, z: 1 };

describe('rules', () => {
  it('starts a run with 7 lives', () => {
    expect(START_LIVES).toBe(7);
    expect(newRun().lives).toBe(7);
  });

  it('opens the exit exactly when the required fish are collected', () => {
    const s = newLevelState(2, spawn);
    expect(isExitOpen(s)).toBe(false);
    expect(collectFish(s)).toBe(false);
    expect(collectFish(s)).toBe(true);
    expect(isExitOpen(s)).toBe(true);
    expect(collectFish(s)).toBe(false); // bonus fish: already open
    expect(s.fish).toBe(3);
  });

  it('a level requiring 0 fish starts open', () => {
    expect(isExitOpen(newLevelState(0, spawn))).toBe(true);
  });

  it('refuses the exit while locked, completes once, and banks the fish', () => {
    const run = newRun();
    const s = newLevelState(1, spawn);
    expect(tryExit(s, run)).toBe(false);
    collectFish(s);
    collectFish(s);
    expect(tryExit(s, run)).toBe(true);
    expect(tryExit(s, run)).toBe(false);
    expect(run.totalFish).toBe(2);
  });

  it('respawns at the spawn until a checkpoint is activated', () => {
    const s = newLevelState(0, spawn);
    expect(s.checkpoint).toEqual(spawn);
    expect(activateCheckpoint(s, 0, { x: 5.5, y: 5.5, z: 2 })).toBe(true);
    expect(activateCheckpoint(s, 0, { x: 5.5, y: 5.5, z: 2 })).toBe(false);
    expect(s.checkpoint).toEqual({ x: 5.5, y: 5.5, z: 2 });
  });

  it('loses one life per hit; the 7th loss is game over', () => {
    const run = newRun();
    for (let i = 0; i < 6; i++) expect(loseLife(run)).toBe('respawn');
    expect(run.lives).toBe(1);
    expect(loseLife(run)).toBe('game-over');
    expect(run.lives).toBe(0);
  });

  it('walks the level list and ends after the last', () => {
    expect(nextLevel(LEVELS, 'level1')).toBe('level2');
    expect(nextLevel(LEVELS, 'level3')).toBe('level4');
    expect(nextLevel(LEVELS, LEVELS[LEVELS.length - 1]!)).toBeNull();
    expect(nextLevel(LEVELS, 'unknown')).toBeNull();
  });
});
