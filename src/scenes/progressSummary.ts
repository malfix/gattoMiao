import type Phaser from 'phaser';
import { LEVELS } from '../config';
import { bellCount, levelStars, starCount, type Progress } from '../core/progress';
import { fishTotal, parseLevel } from '../level/loader';

/**
 * Seconds before a level file request that has not answered is given up and asked again (twice,
 * Phaser's loader.maxRetries). Without it one stalled connection keeps the loader, and the scene
 * waiting in preload, stuck forever. Set per file: Phaser's own per-file settings carry an explicit
 * timeout 0 that overrides the game-wide `loader.timeout`.
 */
export const LEVEL_FETCH_TIMEOUT_MS = 8_000;

/** Queues one level file (skipped if already cached), with the stall timeout. */
export function loadLevel(scene: Phaser.Scene, key: string): void {
  scene.load.json(key, `levels/${key}.json`, undefined, { timeout: LEVEL_FETCH_TIMEOUT_MS } as Phaser.Types.Loader.XHRSettingsObject);
}

/** Queue every level file (already-cached ones are skipped): call from a scene's preload. */
export function preloadLevels(scene: Phaser.Scene): void {
  for (const key of LEVELS) loadLevel(scene, key);
}

/** Stars, bells and completed levels over the shipped levels (level files must be loaded). */
export function progressSummary(scene: Phaser.Scene, p: Progress): { stars: number; bells: number; done: number } {
  let stars = 0;
  for (const key of LEVELS) {
    try {
      const lv = parseLevel(scene.cache.json.get(key));
      stars += starCount(levelStars(p.levels[key], fishTotal(lv), lv.par));
    } catch {
      // a broken level file only loses its stars here
    }
  }
  return { stars, bells: bellCount(p, LEVELS), done: LEVELS.filter((k) => k in p.levels).length };
}
