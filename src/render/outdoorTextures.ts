import Phaser from 'phaser';
import { TILE_H, TILE_W, TILE_Z } from '../config';
import { ENEMY_TYPES, type EnemyType, type Material } from '../level/schema';
import { makeCanvas, penSprite, poly, type Ctx, type Pt } from './canvasKit';
import { DPR } from './hidpi';
import * as toon from './cartoon/props';
import { DRAWN_WATER, drawCartoonAo, drawCartoonBlock, drawCartoonRim, drawCartoonWater, drawShore, drawWallLine, drawWave, SHORE_FRAMES, WALL_LINE_W } from './cartoon/terrain';
import { DRAWN } from './style';
import { BLOCK_PAD, BLOCK_TEX_H, bodyFor, drawBlock, type BlockKind, type Wet } from './outdoorArt';
import { DECO_H, DECO_W, drawDeco, drawFoam, drawWater, drawWaterRect, WATER_FRAMES, type DecoKind, type Edge } from './waterArt';
import {
  GATE_BLOCKS,
  MUSHROOM_PX,
  drawBell,
  drawBowl,
  drawCrate,
  drawCrumble,
  drawFish,
  drawGate,
  drawKennel,
  drawLeaf,
  drawLever,
  drawMushroom,
  drawPawPrint,
  drawPlate,
  drawRaft,
  drawStone,
} from './propArt';
import { drawThing, drawVase, LIFE_THINGS, THING_PX, thingKey, VASE_PX, VASE_W } from './lifeArt';
import { drawBrambles, drawMud, drawThistles, HAZARD_PAD } from './hazardArt';
import { drawEnemy, ENEMY_FEET_Y, ENEMY_FRAMES, ENEMY_H, ENEMY_W } from './enemyArt';
import { CROW_PALETTE, drawGull, GULL_BODY, GULL_FEET_Y, GULL_FRAMES, GULL_H, GULL_PALETTE, GULL_W, OWL_PALETTE, type GullPalette } from './gullArt';
import { BOSS_KINDS, type BossKind } from '../level/schema';

/**
 * Outdoor textures live as frames of a few large canvas "atlas" pages rather than one texture
 * each: the renderer then batches hundreds of terrain and water sprites into a handful of draw
 * calls. A frame is referenced by a TexRef, spread into `add.image(x, y, ...ref)` / `setTexture(...ref)`.
 */
export type TexRef = [key: string, frame: string];

const PAGE_SIZE = 2048;
/** Empty px between frames, so linear filtering never bleeds a neighbour in. */
const GAP = 2;

interface Page {
  tex: Phaser.Textures.CanvasTexture;
  ctx: Ctx;
  x: number;
  y: number;
  rowH: number;
  dirty: boolean;
}
interface Atlas {
  pages: Page[];
  frames: Map<string, TexRef>;
}
const atlases = new WeakMap<Phaser.Textures.TextureManager, Atlas>();

function atlasOf(scene: Phaser.Scene): Atlas {
  let a = atlases.get(scene.textures);
  if (!a) {
    a = { pages: [], frames: new Map() };
    atlases.set(scene.textures, a);
  }
  return a;
}

function newPage(scene: Phaser.Scene, a: Atlas): Page {
  const key = `outdoor-atlas-${a.pages.length}`;
  const tex = scene.textures.createCanvas(key, PAGE_SIZE, PAGE_SIZE)!;
  const page = { tex, ctx: tex.getContext(), x: 0, y: 0, rowH: 0, dirty: true };
  a.pages.push(page);
  return page;
}

/** Bounding box of the pixels with any opacity, or null if the canvas is fully transparent. */
function opaqueBounds(c: Ctx, W: number, H: number): { x: number; y: number; w: number; h: number } | null {
  const data = c.getImageData(0, 0, W, H).data;
  let minX = W, minY = H, maxX = -1, maxY = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (data[(y * W + x) * 4 + 3]! > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
  return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

let scratch: [HTMLCanvasElement, Ctx] | null = null;

/**
 * Draws a frame into the atlas (once per name) and returns its reference.
 * - Drawn at DPR px per design px: the frame samples the high-res pixels but keeps its size in
 *   design units (Frame.setTrim separates the two), so sprites need no scaling on Retina screens.
 * - Transparent margins are trimmed: only the visible part is stored and drawn (every transparent
 *   pixel of a quad still costs the GPU a blend), while the frame keeps its full logical size, so
 *   origins and positions are unchanged.
 */
function addFrame(scene: Phaser.Scene, name: string, w: number, h: number, draw: (c: Ctx) => void): TexRef {
  const a = atlasOf(scene);
  const known = a.frames.get(name);
  if (known) return known;
  const W = Math.ceil(w);
  const H = Math.ceil(h);
  // Physical (texture) px.
  const PW = W * DPR;
  const PH = H * DPR;
  if (!scratch || scratch[0].width < PW || scratch[0].height < PH)
    scratch = makeCanvas(Math.max(PW, scratch?.[0].width ?? 0), Math.max(PH, scratch?.[0].height ?? 0));
  const [sc, sx] = scratch;
  sx.setTransform(1, 0, 0, 1, 0, 0);
  sx.clearRect(0, 0, sc.width, sc.height);
  sx.save();
  sx.scale(DPR, DPR);
  sx.beginPath();
  sx.rect(0, 0, W, H);
  sx.clip();
  draw(sx);
  sx.restore();
  const b = opaqueBounds(sx, PW, PH) ?? { x: 0, y: 0, w: 1, h: 1 };

  let page = a.pages[a.pages.length - 1] ?? newPage(scene, a);
  if (page.x + b.w > PAGE_SIZE) {
    page.x = 0;
    page.y += page.rowH + GAP;
    page.rowH = 0;
  }
  if (page.y + b.h > PAGE_SIZE) page = newPage(scene, a);
  page.ctx.drawImage(sc, b.x, b.y, b.w, b.h, page.x, page.y, b.w, b.h);
  const frame = page.tex.add(name, 0, page.x, page.y, b.w, b.h)!;
  if (DPR !== 1 || b.w !== W || b.h !== H) frame.setTrim(W, H, b.x / DPR, b.y / DPR, b.w / DPR, b.h / DPR);
  if (DPR !== 1) {
    // The WebGL batcher sizes the quad by the cut size, which updateUVs (above) has already turned
    // into texture coordinates over the high-res pixels: shrink it to design units.
    frame.cutWidth = b.w / DPR;
    frame.cutHeight = b.h / DPR;
  }
  page.x += b.w + GAP;
  page.rowH = Math.max(page.rowH, b.h);
  page.dirty = true;
  const ref: TexRef = [page.tex.key, name];
  a.frames.set(name, ref);
  return ref;
}

/** Uploads atlas pages that changed since the last call (after generating a batch of frames). */
export function flushAtlas(scene: Phaser.Scene): void {
  for (const p of atlasOf(scene).pages)
    if (p.dirty) {
      p.tex.refresh();
      p.dirty = false;
    }
}

/** Reference to an atlas frame generated earlier. */
export function tex(scene: Phaser.Scene, name: string): TexRef {
  const ref = atlasOf(scene).frames.get(name);
  if (!ref) throw new Error(`outdoor texture "${name}" was not generated`);
  return ref;
}

/** Frame names of the fixed outdoor textures. */
export const OUT = {
  fish: 'fish',
  crate: 'crate',
  bowl: 'bowl',
  bowlActive: 'bowl-active',
  kennelLocked: 'kennel-locked',
  kennelOpen: 'kennel-open',
  slab: 'slab',
  cushion: 'cushion',
  brambles: 'hazard-rovi',
  thistles: 'hazard-cardi',
  mud: 'hazard-fango',
  crumble: 'crumble',
  leverOff: 'lever-off',
  leverOn: 'lever-on',
  gate: 'gate',
  leaf: 'leaf',
  bell: 'bell',
  stone: 'stone',
  plate: 'plate',
  paw: 'paw',
  vase: 'vase',
} as const;

/** Boss bird frame (see gullArt for the frame indices); each kind of bird has its own palette. */
export const gullKey = (frame: number, kind: BossKind = 'gabbiano') => `${kind === 'gabbiano' ? 'gull' : kind === 'corvo' ? 'crow' : 'owl'}-${frame}`;
const BOSS_PALETTES: Record<BossKind, GullPalette> = { gabbiano: GULL_PALETTE, corvo: CROW_PALETTE, gufo: OWL_PALETTE };
/** Origins: feet (standing frames) and body centre (flying frames, which rotate around it). */
export const GULL_ORIGIN_Y = GULL_FEET_Y / GULL_H;
export const GULL_BODY_ORIGIN: readonly [number, number] = [GULL_BODY[0] / GULL_W, GULL_BODY[1] / GULL_H];

/** Enemy sprites are drawn at 2× and shown at half scale. */
export const ENEMY_RES = 2;
export const ENEMY_ORIGIN_Y = ENEMY_FEET_Y / ENEMY_H;
export const enemyKey = (type: EnemyType, frame: number) => `enemy-${type}-${frame}`;

export const waterKey = (frame: number, shallow: boolean) => `water-${shallow ? 'shallow' : 'deep'}-${frame}`;
/** 64 × 32 repeating rectangle of deep water: a standalone texture, for the background TileSprite. */
export const waterRectKey = (frame: number) => `water-rect-${frame}`;
export const foamKey = (edge: Edge, frame: number) => `foam-${edge}-${frame}`;
export const decoKey = (kind: DecoKind, variant: number) => `deco-${kind}-${variant}`;
export const DECO_VARIANTS = 3;
export const DECO_KINDS: readonly DecoKind[] = ['ciuffo', 'fiori', 'felce', 'canne', 'sassi', 'ninfee'];

/** Terrain edge overlays, by edge of the top diamond: back-right, front-right, front-left, back-left. */
export const EDGES: readonly Edge[] = ['br', 'fr', 'fl', 'bl'];
/** Light rim along an edge whose neighbour is lower (ledge). */
export const rimKey = (e: Edge) => `rim-${e}`;
/** Soft shadow along an edge whose neighbour is higher (ambient occlusion at the foot of a wall). */
export const aoKey = (e: Edge) => `ao-${e}`;

/** Texture origin y that puts a block's top-face corner at the image position. */
export const BLOCK_ORIGIN_Y = BLOCK_PAD / BLOCK_TEX_H;
/** Texture origin y that puts a hazard's tile corner at the image position. */
export const HAZARD_ORIGIN_Y = HAZARD_PAD / (TILE_H + HAZARD_PAD);
export { MUSHROOM_PX };

export const blockKey = (kind: BlockKind, variant: number, wet: Wet) => `block-${kind}-${variant}-${wet.L ? 'w' : 'd'}${wet.R ? 'w' : 'd'}`;

/** Draws a block on first use (there are many material × variant × wet combinations). Call flushAtlas after a batch. */
export function ensureBlockTexture(scene: Phaser.Scene, kind: BlockKind, variant: number, wet: Wet): TexRef {
  return addFrame(scene, blockKey(kind, variant, wet), TILE_W, BLOCK_TEX_H, (c) => {
    c.translate(0, BLOCK_PAD);
    if (DRAWN) drawCartoonBlock(c, kind, variant);
    else drawBlock(c, kind, variant, wet);
  });
}

/** Brightness of the cube at height z (lower layers slightly darker so heights read at a glance). */
export const layerBrightness = (z: number, maxH: number) => 0.84 + 0.16 * ((z + 1) / Math.max(1, maxH));

/**
 * The visible part of a column, cubes zmin..h-1, as one texture: drawing a column as a single quad
 * avoids repainting the hidden top face of every cube under another one. The top corner of the
 * top cube's top face is at (32, BLOCK_PAD). Cubes below the surface follow bodyFor(); the z = 0
 * cube gets a wet foot on the faces flagged in `wet`.
 */
export function ensureColumnTexture(
  scene: Phaser.Scene,
  material: Material,
  variant: number,
  zmin: number,
  h: number,
  wet: Wet,
  maxH: number,
): TexRef {
  const n = h - zmin;
  const name = `col-${material}-${variant}-${zmin}-${h}-${maxH}-${zmin === 0 && wet.L ? 'w' : 'd'}${zmin === 0 && wet.R ? 'w' : 'd'}`;
  return addFrame(scene, name, TILE_W, BLOCK_TEX_H + (n - 1) * TILE_Z, (c) => {
    for (let z = zmin; z < h; z++) {
      c.save();
      c.translate(0, BLOCK_PAD + (h - 1 - z) * TILE_Z);
      const kind: BlockKind = z === h - 1 ? material : `body:${bodyFor(material, h - 1 - z)}`;
      if (DRAWN) {
        drawCartoonBlock(c, kind, variant, h - 1 - z);
        c.restore();
        continue; // flat colours: heights are told apart by the ink lines
      }
      drawBlock(c, kind, variant, z === 0 ? wet : {});
      // Darken the cube's silhouette: same as multiplying by the brightness on opaque pixels.
      poly(c, [[32, 0], [64, 16], [64, 48], [32, 64], [0, 48], [0, 16]], `rgba(0,0,0,${1 - layerBrightness(z, maxH)})`);
      c.restore();
    }
  });
}

const CORNER: Record<'t' | 'r' | 'b' | 'l', Pt> = { t: [TILE_W / 2, 0], r: [TILE_W, TILE_H / 2], b: [TILE_W / 2, TILE_H], l: [0, TILE_H / 2] };
const EDGE_ENDS: Record<Edge, [Pt, Pt]> = { br: [CORNER.t, CORNER.r], fr: [CORNER.r, CORNER.b], fl: [CORNER.b, CORNER.l], bl: [CORNER.l, CORNER.t] };
const lerp = (a: Pt, b: Pt, k: number): Pt => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
const CENTRE: Pt = [TILE_W / 2, TILE_H / 2];

function drawRim(c: Ctx, e: Edge): void {
  const [a, b] = EDGE_ENDS[e];
  // Inset 1.5px towards the centre so the line sits on the top face.
  const ia = lerp(a, CENTRE, 0.06);
  const ib = lerp(b, CENTRE, 0.06);
  c.strokeStyle = 'rgba(255,255,255,0.45)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(...ia);
  c.lineTo(...ib);
  c.stroke();
}

function drawAo(c: Ctx, e: Edge): void {
  const [a, b] = EDGE_ENDS[e];
  for (const [k, alpha] of [[0.42, 0.08], [0.26, 0.1], [0.12, 0.12]] as const) poly(c, [a, b, lerp(b, CENTRE, k), lerp(a, CENTRE, k)], `rgba(0,0,0,${alpha})`);
}

/** Cartoon: vertical ink line down the end of a wall `drop` blocks high; origin (0.5, 0). Flush after a batch. */
export function ensureWallLine(scene: Phaser.Scene, drop: number): TexRef {
  const px = Math.round(drop * TILE_Z);
  return addFrame(scene, `wall-line-${px}`, WALL_LINE_W, px + 2, (c) => drawWallLine(c, px));
}

/** Cartoon: foam of a water tile, by the edges and corners that touch land. Returns the frame name for a water frame. */
export function ensureShore(scene: Phaser.Scene, edges: readonly Edge[], corners: readonly number[]): (waterFrame: number) => string {
  const name = (step: number) => `shore-${edges.join('')}-${corners.join('')}-${step}`;
  for (let i = 0; i < SHORE_FRAMES; i++) addFrame(scene, name(i), TILE_W, TILE_H, (c) => drawShore(c, i, edges, corners));
  return (f) => name(Math.floor((f * SHORE_FRAMES) / WATER_FRAMES) % SHORE_FRAMES);
}
export const WAVE = 'wave';

/** A texture of its own, drawn at DPR (the caller scales it back by 1 / DPR). */
function addStandalone(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const [cv, c] = makeCanvas(w, h, DPR);
  draw(c);
  scene.textures.addCanvas(key, cv);
}

/** Generates every fixed outdoor texture (props, water, hazards, enemies, decorations, edge overlays). */
export function generateOutdoorTextures(scene: Phaser.Scene): void {
  const add = (name: string, w: number, h: number, draw: (c: Ctx) => void) => addFrame(scene, name, w, h, draw);
  add(OUT.fish, 26, 16, DRAWN ? toon.fish : drawFish);
  add(OUT.bowl, 34, 23, (c) => (DRAWN ? toon.bowl : drawBowl)(c, false));
  add(OUT.bowlActive, 34, 23, (c) => (DRAWN ? toon.bowl : drawBowl)(c, true));
  add(OUT.kennelLocked, 64, 64, (c) => (DRAWN ? toon.kennel : drawKennel)(c, false));
  add(OUT.kennelOpen, 64, 64, (c) => (DRAWN ? toon.kennel : drawKennel)(c, true));
  add(OUT.crate, TILE_W, TILE_H + TILE_Z, DRAWN ? toon.crate : drawCrate);
  add(OUT.cushion, TILE_W, TILE_H + MUSHROOM_PX, DRAWN ? toon.mushroom : drawMushroom);
  add(OUT.slab, TILE_W, TILE_H + TILE_Z / 4, (c) => (DRAWN ? toon.raft : drawRaft)(c, TILE_Z / 4));
  add(OUT.crumble, TILE_W, TILE_H + TILE_Z / 4, (c) => (DRAWN ? toon.crumble : drawCrumble)(c, TILE_Z / 4));
  add(OUT.leverOff, 40, 44, (c) => (DRAWN ? toon.lever : drawLever)(c, false));
  add(OUT.leverOn, 40, 44, (c) => (DRAWN ? toon.lever : drawLever)(c, true));
  add(OUT.gate, TILE_W, TILE_H + GATE_BLOCKS * TILE_Z + 8, (c) => {
    c.translate(0, 8);
    if (DRAWN) toon.gate(c, GATE_BLOCKS * TILE_Z);
    else drawGate(c);
  });
  add(OUT.leaf, 10, 6, DRAWN ? toon.leaf : drawLeaf);
  add(OUT.bell, 24, 28, DRAWN ? toon.bell : drawBell);
  add(OUT.stone, 12, 10, DRAWN ? toon.stone : drawStone);
  add(OUT.plate, TILE_W, TILE_H, DRAWN ? toon.plate : drawPlate);
  add(OUT.paw, 20, 16, DRAWN ? toon.paw : drawPawPrint);
  add(OUT.vase, VASE_W, VASE_PX, drawVase);
  for (const k of LIFE_THINGS) add(thingKey(k), THING_PX, THING_PX, (c) => drawThing(c, k));
  add(OUT.brambles, TILE_W, TILE_H + HAZARD_PAD, (c) => (DRAWN ? toon.brambles : drawBrambles)(c));
  add(OUT.thistles, TILE_W, TILE_H + HAZARD_PAD, (c) => (DRAWN ? toon.thistles : drawThistles)(c));
  add(OUT.mud, TILE_W, TILE_H + HAZARD_PAD, (c) => (DRAWN ? toon.mud : drawMud)(c));
  for (const e of EDGES) {
    add(rimKey(e), TILE_W, TILE_H, (c) => (DRAWN ? drawCartoonRim : drawRim)(c, e));
    add(aoKey(e), TILE_W, TILE_H, (c) => (DRAWN ? drawCartoonAo : drawAo)(c, e));
  }

  if (DRAWN) add(WAVE, 32, 10, drawWave);
  for (let f = 0; f < WATER_FRAMES; f++) {
    if (DRAWN) {
      // Flat water: the waves are sprites of their own and the shore has its own frames.
      add(waterKey(f, false), TILE_W, TILE_H, drawCartoonWater);
      add(waterKey(f, true), TILE_W, TILE_H, drawCartoonWater);
      addStandalone(scene, waterRectKey(f), TILE_W, TILE_H, (c) => {
        c.fillStyle = DRAWN_WATER;
        c.fillRect(0, 0, TILE_W, TILE_H);
      });
      continue;
    }
    add(waterKey(f, false), TILE_W, TILE_H, (c) => drawWater(c, f, false));
    add(waterKey(f, true), TILE_W, TILE_H, (c) => drawWater(c, f, true));
    for (const e of EDGES) add(foamKey(e, f), TILE_W, TILE_H, (c) => drawFoam(c, f, e));
    addStandalone(scene, waterRectKey(f), TILE_W, TILE_H, (c) => drawWaterRect(c, f));
  }

  for (const type of ENEMY_TYPES)
    for (let f = 0; f < ENEMY_FRAMES[type] + (type === 'riccio' ? 1 : 0); f++) {
      const sprite = penSprite(ENEMY_W, ENEMY_H, ENEMY_RES, (p) => drawEnemy(p, type, f), 4, 32);
      add(enemyKey(type, f), sprite.width, sprite.height, (c) => c.drawImage(sprite, 0, 0));
    }

  for (const kind of BOSS_KINDS)
    for (let f = 0; f < GULL_FRAMES; f++) {
      const sprite = penSprite(GULL_W, GULL_H, ENEMY_RES, (p) => drawGull(p, f, BOSS_PALETTES[kind]), 8, 60);
      add(gullKey(f, kind), sprite.width, sprite.height, (c) => c.drawImage(sprite, 0, 0));
    }

  DECO_KINDS.forEach((kind, k) => {
    for (let v = 0; v < DECO_VARIANTS; v++) add(decoKey(kind, v), DECO_W, DECO_H, (c) => (DRAWN ? toon.deco : drawDeco)(c, kind, 31 + v * 10 + k));
  });
  flushAtlas(scene);
}
