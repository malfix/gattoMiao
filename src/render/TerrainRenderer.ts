import Phaser from 'phaser';
import { blockDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { heightAt, type Level } from '../level/loader';
import { blockKey } from './placeholders';

/**
 * Renders the level heightmap as stacked unit cubes.
 * Cubes are added straight to the scene (not a Container) so entities can depth-sort among them.
 * Cubes fully hidden by their column above and both front neighbours are skipped.
 */
export class TerrainRenderer {
  readonly blocks: Phaser.GameObjects.Image[] = [];

  constructor(scene: Phaser.Scene, level: Level) {
    const maxH = Math.max(1, ...level.heights.flat());
    for (let cy = 0; cy < level.depth; cy++) {
      for (let cx = 0; cx < level.width; cx++) {
        const h = heightAt(level, cx, cy);
        const material = level.materials[cy]![cx]!;
        for (let z = 0; z < h; z++) {
          const hidden =
            z < h - 1 && heightAt(level, cx + 1, cy) > z && heightAt(level, cx, cy + 1) > z;
          if (hidden) continue;
          const p = worldToScreen(cx, cy, z + 1);
          const img = scene.add.image(p.x, p.y, blockKey(material)).setOrigin(0.5, 0);
          img.setDepth(blockDepth(cx, cy, z));
          // Lower layers slightly darker so heights read at a glance.
          const f = 0.72 + 0.28 * ((z + 1) / maxH);
          const c = Math.round(255 * f);
          img.setTint(Phaser.Display.Color.GetColor(c, c, c));
          this.blocks.push(img);
        }
      }
    }
  }
}
