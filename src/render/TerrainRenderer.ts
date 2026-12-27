import Phaser from 'phaser';
import { TILE_W, TILE_Z, WATER_Z } from '../config';
import { blockDepth, entityDepth } from '../core/depth';
import { cellTopCorner, screenToWorld, vecFromView, worldToScreen } from '../core/iso';
import { heightAt, type Level } from '../level/loader';
import type { Material } from '../level/schema';
import { cellHash } from './canvasKit';
import { DPR } from './hidpi';
import { LOW_QUALITY } from './quality';
import { BLOCK_PAD, BLOCK_TEX_H } from './outdoorArt';
import { DECO_ANCHOR, DECO_H, DECO_W, WATER_FRAMES, type DecoKind, type Edge } from './waterArt';
import { inkOverlays } from './cartoon/overlays';
import { SHORE_CORNERS } from './cartoon/terrain';
import { CARTOON } from './style';
import { aoKey, DECO_VARIANTS, decoKey, EDGES, ensureColumnTexture, ensureShore, ensureWallLine, flushAtlas, foamKey, rimKey, tex, waterKey, waterRectKey, WAVE } from './outdoorTextures';

/** Neighbour across each screen edge of a tile top (see EDGES), as a view-space offset. */
const NEIGHBOUR: Record<Edge, [number, number]> = {
  br: [0, -1],
  fr: [1, 0],
  fl: [0, 1],
  bl: [-1, 0],
};

/** World offset of the neighbour across screen edge `e` under the current view rotation. */
function neighbour(e: Edge): [number, number] {
  const [dx, dy] = NEIGHBOUR[e];
  const w = vecFromView(dx, dy);
  return [w.x, w.y];
}

/** Cells of water drawn as tiles around the map (beyond them, the repeating background). */
const WATER_MARGIN = 2;
/** Water animation speed, frames per second. */
const WATER_FPS = LOW_QUALITY ? 4 : 8;
/** Material variants per block, picked per cell so repeated blocks don't look stamped. */
const VARIANTS = 3;

interface WaterTile {
  img: Phaser.GameObjects.Image;
  shallow: boolean;
  foam: { img: Phaser.GameObjects.Image; key(frame: number): string }[];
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
  /** Cartoon only: little waves drifting on the open water. */
  private readonly waves: { img: Phaser.GameObjects.Image; x: number; phase: number }[] = [];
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
        // Cartoon tops are a checkerboard: odd variants are the darker cells.
        const variant = CARTOON ? ((cx + cy) & 1) + 2 * (cellHash(cx, cy) % 2) : cellHash(cx, cy) % VARIANTS;
        // Cubes covered by the column above and both front neighbours are never seen; they are
        // always the lowest ones, so the visible part is the range zmin..h-1, drawn as one image.
        // Front neighbours are across the front-right and front-left edges (they turn with the view).
        const [rx, ry] = neighbour('fr');
        const [lx, ly] = neighbour('fl');
        const frontR = heightAt(level, cx + rx, cy + ry);
        const frontL = heightAt(level, cx + lx, cy + ly);
        const frontMin = Math.min(frontR, frontL);
        const zmin = Math.min(h - 1, frontMin);
        // The bottom block gets a wet, algae-streaked foot on the faces that stand in water.
        const wet = { L: frontL === 0, R: frontR === 0 };
        const p = cellTopCorner(cx, cy, h);
        const img = scene.add
          .image(p.x, p.y, ...ensureColumnTexture(scene, material, variant, zmin, h, wet, maxH))
          .setOrigin(0.5, BLOCK_PAD / (BLOCK_TEX_H + (h - 1 - zmin) * TILE_Z))
          .setDepth(blockDepth(cx, cy, h - 1));
        this.blocks.push(img);
        this.addEdgeOverlays(cx, cy, h);
        if (!LOW_QUALITY && !reserved.has(`${cx},${cy}`)) this.addLandDeco(cx, cy, h, material);
      }
    }
    flushAtlas(scene);
  }

  /** Repeating deep water under everything, filling the camera bounds (call after setting them). */
  addWaterBackground(x: number, y: number, w: number, h: number): void {
    // Align the 64 × 32 pattern with the tile grid at the water height.
    const ox = -TILE_W / 2;
    const oy = -WATER_Z * TILE_Z;
    this.background?.destroy();
    this.background = this.scene.add
      .tileSprite(x, y, w, h, waterRectKey(this.waterFrame))
      .setOrigin(0, 0)
      .setDepth(-1e6)
      // The pattern texture is drawn at DPR: scale it back; tile offsets are in texture px.
      .setTileScale(1 / DPR);
    this.background.tilePositionX = (x - ox) * DPR;
    this.background.tilePositionY = (y - oy) * DPR;
    if (CARTOON && !LOW_QUALITY) this.scatterWaves(x, y, w, h);
  }

  /** Waves on the background, where no water tile covers it. */
  private scatterWaves(x: number, y: number, w: number, h: number): void {
    const { width, depth } = this.level;
    for (let gy = 0; gy * 58 < h; gy++)
      for (let gx = 0; gx * 130 < w; gx++) {
        const hash = cellHash(gx + 7, gy + 3);
        const px = x + gx * 130 + (hash % 90);
        const py = y + gy * 58 + ((hash >>> 8) % 40);
        const c = screenToWorld(px, py, WATER_Z);
        const M = WATER_MARGIN + 0.5;
        if (c.x < -M || c.y < -M || c.x > width + M || c.y > depth + M) this.addWave(px, py, -1e6 + 1, hash);
      }
  }

  private addWave(x: number, y: number, depth: number, hash: number): void {
    this.waves.push({ img: this.scene.add.image(x, y, ...tex(this.scene, WAVE)).setDepth(depth), x, phase: hash % 7 });
  }

  /** Removes everything this renderer added (to rebuild it after the view turns). */
  destroy(): void {
    for (const img of [...this.blocks, ...this.overlays, ...this.decorations]) img.destroy();
    for (const t of this.water) {
      t.img.destroy();
      for (const f of t.foam) f.img.destroy();
    }
    for (const w of this.waves) w.img.destroy();
    this.waves.length = 0;
    this.background?.destroy();
    this.blocks.length = this.overlays.length = this.decorations.length = this.water.length = 0;
    this.background = undefined;
  }

  /** Advances the water animation. */
  update(dt: number): void {
    this.waterTime += dt;
    for (const w of this.waves) w.img.x = w.x + Math.sin(this.waterTime * 0.8 + w.phase) * 4;
    const frame = Math.floor(this.waterTime * WATER_FPS) % WATER_FRAMES;
    if (frame === this.waterFrame) return;
    this.waterFrame = frame;
    for (const t of this.water) {
      t.img.setFrame(waterKey(frame, t.shallow));
      for (const f of t.foam) f.img.setFrame(f.key(frame));
    }
    this.background?.setTexture(waterRectKey(frame));
  }

  private addWater(cx: number, cy: number, reserved: Set<string>): void {
    const { level, scene } = this;
    let shallow = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (heightAt(level, cx + dx, cy + dy) > 0) shallow = true;
    const p = cellTopCorner(cx, cy, WATER_Z);
    // Above the columns behind (they stand in the water), below anything in this cell.
    const depth = blockDepth(cx, cy, 0) + 1;
    const lily = () => {
      // Water lilies on open water inside the map.
      const inside = cx >= 0 && cy >= 0 && cx < level.width && cy < level.depth;
      if (!LOW_QUALITY && inside && !shallow && !reserved.has(`${cx},${cy}`) && cellHash(cx, cy) % 13 === 0) this.addDeco('ninfee', cx, cy, WATER_Z, depth + 0.2);
    };
    if (CARTOON && !shallow) {
      // Flat water: the background already shows it, and no tile can cover a raft passing by.
      lily();
      if (!LOW_QUALITY && cellHash(cx, cy) % 6 === 0) this.addWave(p.x, p.y + 16, -1e6 + 1, cellHash(cx, cy));
      return;
    }
    const img = scene.add.image(p.x, p.y, ...tex(scene, waterKey(0, shallow))).setOrigin(0.5, 0).setDepth(depth);
    const foam: WaterTile['foam'] = [];
    const land = (dx: number, dy: number) => heightAt(level, cx + dx, cy + dy) > 0;
    if (CARTOON) {
      const edges = EDGES.filter((e) => land(...neighbour(e)));
      // Corners touching land only diagonally.
      const corners = SHORE_CORNERS.flatMap(([vx, vy], k) => {
        const d = vecFromView(vx, vy);
        return land(d.x, d.y) ? [k] : [];
      });
      const key = ensureShore(scene, edges, corners);
      foam.push({ key, img: scene.add.image(p.x, p.y, ...tex(scene, key(0))).setOrigin(0.5, 0).setDepth(depth + 0.1) });
    } else for (const edge of EDGES) {
      const [dx, dy] = neighbour(edge);
      if (land(dx, dy))
        foam.push({ key: (f) => foamKey(edge, f), img: scene.add.image(p.x, p.y, ...tex(scene, foamKey(edge, 0))).setOrigin(0.5, 0).setDepth(depth + 0.1) });
    }
    this.water.push({ img, shallow, foam });
    lily();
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
    const p = cellTopCorner(cx, cy, h);
    // Just above the column's top cube, below any entity standing on it (entity bias ≥ 1).
    const depth = blockDepth(cx, cy, h - 1) + 0.5;
    if (CARTOON) {
      const at = (vx: number, vy: number) => {
        const d = vecFromView(vx, vy);
        return heightAt(this.level, cx + d.x, cy + d.y);
      };
      for (const o of inkOverlays(h, at)) {
        const [x, y, ref] = o.kind === 'wall' ? [p.x + o.x, p.y + o.y, ensureWallLine(this.scene, o.drop)] : [p.x, p.y, tex(this.scene, (o.kind === 'rim' ? rimKey : aoKey)(o.edge))];
        this.overlays.push(this.scene.add.image(x, y, ...ref).setOrigin(0.5, 0).setDepth(depth));
      }
      return;
    }
    for (const e of EDGES) {
      const [dx, dy] = neighbour(e);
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
  [level.spawn, level.exit, ...level.checkpoints, ...level.breakables, ...level.hazards, ...level.cushions, ...level.fish, ...level.crumbles, ...level.switches].forEach(add);
  for (const sw of level.switches) for (const [x, y] of [...sw.bridge, ...sw.gate]) add({ x, y });
  for (const e of level.enemies) for (const [x, y] of e.path) add({ x: Math.round(x), y: Math.round(y) });
  for (const p of level.platforms) for (const [x, y] of p.path) add({ x: Math.round(x), y: Math.round(y) });
  return out;
}

