import Phaser from 'phaser';
import { blockDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { heightAt, type Level } from '../level/loader';
import { aoKey, blockKey, EDGES, rimKey, type Edge } from './placeholders';

/** Neighbour cell across each edge of a tile top (see EDGES). */
const NEIGHBOUR: Record<Edge, [number, number]> = {
  br: [0, -1],
  fr: [1, 0],
  fl: [0, 1],
  bl: [-1, 0],
};

/**
 * Renders the level heightmap as stacked unit cubes.
 * Cubes are added straight to the scene (not a Container) so entities can depth-sort among them.
 * Cubes fully hidden by their column above and both front neighbours are skipped.
 *
 * Readability aids on each column top: a light rim along edges that drop to a lower neighbour
 * (ledges), and a soft shadow along edges at the foot of a higher neighbour (walls).
 */
export class TerrainRenderer {
  readonly blocks: Phaser.GameObjects.Image[] = [];
  readonly overlays: Phaser.GameObjects.Image[] = [];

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
        if (h > 0) this.addEdgeOverlays(scene, level, cx, cy, h);
      }
    }
  }

  private addEdgeOverlays(scene: Phaser.Scene, level: Level, cx: number, cy: number, h: number): void {
    const p = worldToScreen(cx, cy, h);
    // Just above the column's top cube, below any entity standing on it (entity bias ≥ 1).
    const depth = blockDepth(cx, cy, h - 1) + 0.5;
    for (const e of EDGES) {
      const [dx, dy] = NEIGHBOUR[e];
      const n = heightAt(level, cx + dx, cy + dy);
      const key = n < h ? rimKey(e) : n > h ? aoKey(e) : null;
      if (key) this.overlays.push(scene.add.image(p.x, p.y, key).setOrigin(0.5, 0).setDepth(depth));
    }
  }
}
