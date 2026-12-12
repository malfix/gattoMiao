import type Phaser from 'phaser';
import { LEVELS } from '../config';
import { bellCount, levelStars, starCount, type Progress } from '../core/progress';
import { fishTotal, parseLevel } from '../level/loader';

/** Queue every level file (already-cached ones are skipped): call from a scene's preload. */
export function preloadLevels(scene: Phaser.Scene): void {
  for (const key of LEVELS) scene.load.json(key, `levels/${key}.json`);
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
