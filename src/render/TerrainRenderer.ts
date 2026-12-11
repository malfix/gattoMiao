import Phaser from 'phaser';
import { TILE_W, TILE_Z } from '../config';
import { blockDepth, entityDepth } from '../core/depth';
import { worldToScreen } from '../core/iso';
import { heightAt, type Level } from '../level/loader';
import type { Material } from '../level/schema';
import { cellHash } from './canvasKit';
import { bodyFor, DECO_ANCHOR, DECO_H, DECO_W, WATER_FRAMES, type BlockKind, type DecoKind, type Edge } from './outdoorArt';
import { aoKey, BLOCK_ORIGIN_Y, DECO_VARIANTS, decoKey, EDGES, ensureBlockTexture, flushAtlas, foamKey, rimKey, tex, waterKey, waterRectKey } from './outdoorTextures';

/** Neighbour cell across each edge of a tile top (see EDGES). */
const NEIGHBOUR: Record<Edge, [number, number]> = {
  br: [0, -1],
  fr: [1, 0],
  fl: [0, 1],
  bl: [-1, 0],
};

/** Height of the water surface, tiles: it laps over the foot of the columns. */
export const WATER_Z = 0.2;
/** Cells of water drawn as tiles around the map (beyond them, the repeating background). */
const WATER_MARGIN = 2;
/** Water animation speed, frames per second. */
const WATER_FPS = 8;
/** Material variants per block, picked per cell so repeated blocks don't look stamped. */
const VARIANTS = 3;

interface WaterTile {
  img: Phaser.GameObjects.Image;
  shallow: boolean;
  foam: { img: Phaser.GameObjects.Image; edge: Edge }[];
}

/**
 * Renders the level outdoors: columns of stacked blocks (surface material on top, then soil or
 * sandstone, rock deeper down), animated water in every void cell, foam along the shores, and
 * scattered decorations (grass tufts, flowers, reeds, ferns, pebbles, water lilies).
 * Images are added straight to the scene (not a Container) so entities can depth-sort among them.
 * Cubes fully hidden by their column above and both front neighbours are skipped.
 *
 * Readability aids on each column top: a light rim along edges that drop to a lower neighbour
 * (ledges), and a soft shadow along edges at the foot of a higher neighbour (walls).
 */
export class TerrainRenderer {
  readonly blocks: Phaser.GameObjects.Image[] = [];
  readonly overlays: Phaser.GameObjects.Image[] = [];
  readonly decorations: Phaser.GameObjects.Image[] = [];
  private readonly water: WaterTile[] = [];
  private background?: Phaser.GameObjects.TileSprite;
  private waterTime = 0;
  private waterFrame = 0;

  constructor(
    private scene: Phaser.Scene,
    private level: Level,
  ) {
    const maxH = Math.max(1, ...level.heights.flat());
    const reserved = reservedCells(level);
    for (let cy = -WATER_MARGIN; cy < level.depth + WATER_MARGIN; cy++) {
      for (let cx = -WATER_MARGIN; cx < level.width + WATER_MARGIN; cx++) {
        const h = heightAt(level, cx, cy);
        if (h === 0) {
          this.addWater(cx, cy, reserved);
          continue;
        }
        const material = level.materials[cy]![cx]!;
        const variant = cellHash(cx, cy) % VARIANTS;
        for (let z = 0; z < h; z++) {
          const hidden = z < h - 1 && heightAt(level, cx + 1, cy) > z && heightAt(level, cx, cy + 1) > z;
          if (hidden) continue;
          const kind: BlockKind = z === h - 1 ? material : `body:${bodyFor(material, h - 1 - z)}`;
          // The bottom block gets a wet, algae-streaked foot on the faces that stand in water.
          const wet = z === 0 ? { L: heightAt(level, cx, cy + 1) === 0, R: heightAt(level, cx + 1, cy) === 0 } : {};
          const p = worldToScreen(cx, cy, z + 1);
          const img = scene.add.image(p.x, p.y, ...ensureBlockTexture(scene, kind, variant, wet)).setOrigin(0.5, BLOCK_ORIGIN_Y);
          img.setDepth(blockDepth(cx, cy, z));
          // Lower layers slightly darker so heights read at a glance.
          const f = 0.84 + 0.16 * ((z + 1) / maxH);
          const c = Math.round(255 * f);
          img.setTint(Phaser.Display.Color.GetColor(c, c, c));
          this.blocks.push(img);
        }
        this.addEdgeOverlays(cx, cy, h);
        if (!reserved.has(`${cx},${cy}`)) this.addLandDeco(cx, cy, h, material);
      }
    }
    flushAtlas(scene);
  }

  /** Repeating deep water under everything, filling the camera bounds (call after setting them). */
  addWaterBackground(x: number, y: number, w: number, h: number): void {
    // Align the 64 × 32 pattern with the tile grid at the water height.
    const ox = -TILE_W / 2;
    const oy = -WATER_Z * TILE_Z;
    this.background = this.scene.add
      .tileSprite(x, y, w, h, waterRectKey(this.waterFrame))
      .setOrigin(0, 0)
      .setDepth(-1e6);
    this.background.tilePositionX = x - ox;
    this.background.tilePositionY = y - oy;
  }

  /** Advances the water animation. */
  update(dt: number): void {
    this.waterTime += dt;
    const frame = Math.floor(this.waterTime * WATER_FPS) % WATER_FRAMES;
    if (frame === this.waterFrame) return;
    this.waterFrame = frame;
    for (const t of this.water) {
      t.img.setFrame(waterKey(frame, t.shallow));
      for (const f of t.foam) f.img.setFrame(foamKey(f.edge, frame));
    }
    this.background?.setTexture(waterRectKey(frame));
  }

  private addWater(cx: number, cy: number, reserved: Set<string>): void {
    const { level, scene } = this;
    let shallow = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (heightAt(level, cx + dx, cy + dy) > 0) shallow = true;
    const p = worldToScreen(cx, cy, WATER_Z);
    // Above the columns behind (they stand in the water), below anything in this cell.
    const depth = blockDepth(cx, cy, 0) + 1;
    const img = scene.add.image(p.x, p.y, ...tex(scene, waterKey(0, shallow))).setOrigin(0.5, 0).setDepth(depth);
    const foam: WaterTile['foam'] = [];
    for (const edge of EDGES) {
      const [dx, dy] = NEIGHBOUR[edge];
      if (heightAt(level, cx + dx, cy + dy) > 0)
        foam.push({ edge, img: scene.add.image(p.x, p.y, ...tex(scene, foamKey(edge, 0))).setOrigin(0.5, 0).setDepth(depth + 0.1) });
    }
    this.water.push({ img, shallow, foam });
    // Water lilies on open water inside the map.
    const inside = cx >= 0 && cy >= 0 && cx < level.width && cy < level.depth;
    if (inside && !shallow && !reserved.has(`${cx},${cy}`) && cellHash(cx, cy) % 13 === 0) this.addDeco('ninfee', cx, cy, WATER_Z, depth + 0.2);
  }

  private addLandDeco(cx: number, cy: number, h: number, m: Material): void {
    const hash = cellHash(cx, cy);
    const shore = h === 1 && (Object.values(NEIGHBOUR) as [number, number][]).some(([dx, dy]) => heightAt(this.level, cx + dx, cy + dy) === 0);
    let kind: DecoKind | null = null;
    if (shore && (m === 'sabbia' || m === 'prato') && hash % 3 === 0) kind = 'canne';
    else if ((m === 'prato' || m === 'sentiero' || m === 'lastre') && hash % 4 === 0) kind = 'ciuffo';
    else if (m === 'fiorito' && hash % 4 === 0) kind = 'fiori';
    else if (m === 'muschio' && hash % 5 === 0) kind = 'felce';
    else if ((m === 'roccia' || m === 'ghiaia') && hash % 6 === 0) kind = 'sassi';
    if (kind) this.addDeco(kind, cx, cy, h, entityDepth(cx + 0.5, cy + 0.5, h, 0.3, 1));
  }

  private addDeco(kind: DecoKind, cx: number, cy: number, z: number, depth: number): void {
    const hash = cellHash(cx, cy);
    // Small offset inside the cell so decorations don't line up on the grid.
    const ox = ((hash >>> 8) % 100) / 100 - 0.5;
    const oy = ((hash >>> 16) % 100) / 100 - 0.5;
    const p = worldToScreen(cx + 0.5 + ox * 0.4, cy + 0.5 + oy * 0.4, z);
    const img = this.scene.add
      .image(p.x, p.y, ...tex(this.scene, decoKey(kind, (hash >>> 4) % DECO_VARIANTS)))
      .setOrigin(DECO_ANCHOR[0] / DECO_W, DECO_ANCHOR[1] / DECO_H)
      .setDepth(depth)
      .setFlipX((hash & 1) === 1);
    this.decorations.push(img);
  }

  private addEdgeOverlays(cx: number, cy: number, h: number): void {
    const p = worldToScreen(cx, cy, h);
    // Just above the column's top cube, below any entity standing on it (entity bias ≥ 1).
    const depth = blockDepth(cx, cy, h - 1) + 0.5;
    for (const e of EDGES) {
      const [dx, dy] = NEIGHBOUR[e];
      const n = heightAt(this.level, cx + dx, cy + dy);
      const key = n < h ? rimKey(e) : n > h ? aoKey(e) : null;
      if (key) this.overlays.push(this.scene.add.image(p.x, p.y, ...tex(this.scene, key)).setOrigin(0.5, 0).setDepth(depth));
    }
  }
}

/** Cells where something stands (or that the player must read clearly): no decorations there. */
function reservedCells(level: Level): Set<string> {
  const out = new Set<string>();
  const add = (p: { x: number; y: number }) => out.add(`${p.x},${p.y}`);
  [level.spawn, level.exit, ...level.checkpoints, ...level.breakables, ...level.hazards, ...level.cushions, ...level.fish].forEach(add);
  for (const e of level.enemies) for (const [x, y] of e.path) add({ x: Math.round(x), y: Math.round(y) });
  for (const p of level.platforms) for (const [x, y] of p.path) add({ x: Math.round(x), y: Math.round(y) });
  return out;
}

