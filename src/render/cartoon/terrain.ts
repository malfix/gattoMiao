/**
 * Terrain of the drawn styles: flat checkered tops, chunky two-tone walls, turf dripping over the edges.
 * Ink lines are not part of the blocks: they are overlays placed only where a wall really ends
 * (TerrainRenderer), so a wall several cells long reads as one shape.
 * Same geometry as outdoorArt.ts: a top is a 64 × 32 diamond, a side is 32 px tall.
 */
import type { Material } from '../../level/schema';
import { halftone, hashStr, poly, rnd, type Ctx, type Pt } from '../canvasKit';
import { inFace, inTop } from '../isoPaint';
import type { BlockKind, BodyKind } from '../outdoorArt';
import type { Edge } from '../waterArt';
import { flat, groundShade, INK, outline, oval, stroke } from './ink';
import { THEME, tone, type Tones } from './theme';

export const DRAWN_WATER = THEME.water.base;

const BODY: Record<BodyKind, Tones> = THEME.body ?? { terra: ['#c67a45', '#9b5535'], roccia: ['#8d85b8', '#6a6198'], arenaria: ['#f0b95a', '#cf9142'] };
const GRASS_DRIP: Tones = ['#55b82c', '#3f9a26'];

interface Look {
  /** The two tones of the checkerboard. */
  top: [string, string];
  body: BodyKind;
  /** Turf (or snow, moss…) hanging over the edge; otherwise a plain light cap. */
  drip?: Tones;
  mark?: (c: Ctx, r: () => number) => void;
  /** Wall colours, when not those of the body. */
  side?: Tones;
}
const spots = (col: string, n: number, rx: number, ry = rx) => (c: Ctx, r: () => number) => {
  for (let i = 0; i < n; i++) flat(c, oval(8 + r() * 48, 8 + r() * 48, rx, ry), col);
};
const rows = (col: string, n: number, w: number) => (c: Ctx) => {
  for (let i = 1; i < n; i++) stroke(c, `M0 ${(64 * i) / n}H64`, col, w);
};

const LOOKS: Record<Material, Look> = {
  prato: { top: ['#7ddc3f', '#6fcf35'], body: 'terra', drip: GRASS_DRIP },
  fiorito: {
    top: ['#7ddc3f', '#6fcf35'],
    body: 'terra',
    drip: GRASS_DRIP,
    mark: (c, r) => {
      for (const col of ['#ffffff', '#ff5d6e', '#ffd84a']) {
        const x = 10 + r() * 44, y = 10 + r() * 44;
        for (let k = 0; k < 5; k++) flat(c, oval(x + Math.cos(k * 1.257) * 3.4, y + Math.sin(k * 1.257) * 3.4, 2.5, 2.5), col);
        flat(c, oval(x, y, 2, 2), col === '#ffd84a' ? '#e8782a' : '#ffc928');
      }
    },
  },
  erbaalta: {
    top: ['#4fbf3a', '#45b033'],
    body: 'terra',
    drip: ['#3a9a2c', '#2c8026'],
    mark: (c, r) => {
      for (let i = 0; i < 7; i++) {
        const x = 8 + r() * 48, y = 8 + r() * 48;
        stroke(c, `M${x - 4} ${y - 4}L${x} ${y}M${x + 1} ${y - 6}L${x} ${y}`, '#2f8a2a', 2.4);
      }
    },
  },
  sentiero: { top: ['#f2bd6b', '#eab05c'], body: 'terra', mark: spots('rgba(170,95,30,.28)', 5, 2.6) },
  ciottoli: {
    top: ['#d6cbd8', '#c8bccd'],
    body: 'terra',
    mark: (c) => {
      for (const [x, y] of [[14, 15], [41, 12], [30, 34], [54, 38], [12, 47], [40, 55]] as const) stroke(c, oval(x, y, 9, 7.5), THEME.line(0.24), 2.4);
    },
  },
  ghiaia: { top: ['#b9afa6', '#ada299'], body: 'terra', mark: (c, r) => (spots('#d8cfc4', 7, 4, 3.4)(c, r), spots('#8f857f', 6, 3.4, 3)(c, r)) },
  sabbia: { top: ['#ffe28a', '#ffd873'], body: 'arenaria', mark: spots('rgba(190,120,30,.3)', 4, 2.2) },
  roccia: { top: ['#b3acd6', '#a69ecb'], body: 'roccia', mark: (c, r) => { const x = 14 + r() * 26, y = 18 + r() * 24; stroke(c, `M${x} ${y}l9 5l4 9`, THEME.line(0.35), 2.6); } },
  muschio: { top: ['#a7cf5a', '#98c44e'], body: 'roccia', drip: ['#7fae3a', '#658f30'], mark: spots('rgba(70,120,30,.3)', 4, 5, 4) },
  lastre: { top: ['#c9c3e6', '#bbb4dc'], body: 'terra', mark: (c) => stroke(c, 'M32 0V64M0 32H64', THEME.line(0.24), 2.4) },
  assi: { top: ['#e2a05c', '#d8944f'], body: 'terra', side: ['#b0713c', '#86502c'], mark: rows('rgba(90,40,20,.45)', 4, 2.4) },
  ghiaccio: { top: ['#c8f1ff', '#b4e8fc'], body: 'roccia', drip: ['#e6faff', '#b8e4f6'], side: ['#8fb8dc', '#6a92c0'], mark: (c, r) => { const x = 10 + r() * 24, y = 16 + r() * 20; stroke(c, `M${x} ${y + 18}L${x + 18} ${y}M${x + 14} ${y + 20}L${x + 24} ${y + 10}`, '#ffffff', 4); } },
  fango: {
    top: ['#8a5a3c', '#7f5136'],
    body: 'terra',
    drip: ['#6e4530', '#573424'],
    mark: (c, r) => {
      for (let i = 0; i < 3; i++) {
        const x = 12 + r() * 40, y = 12 + r() * 40;
        flat(c, oval(x, y, 9, 7), '#5f3b2a');
        flat(c, oval(x - 2.5, y - 2.5, 3, 1.8), 'rgba(255,255,255,.35)');
      }
    },
  },
  tegole: {
    top: ['#f0694e', '#e65e45'],
    body: 'terra',
    side: ['#ffdf9e', '#e0b270'],
    mark: (c) => {
      for (let j = 0; j < 4; j++) for (let i = -1; i < 4; i++) stroke(c, `M${i * 16 + (j % 2) * 8} ${j * 16 + 6}q8 14 16 0`, 'rgba(110,20,40,.5)', 2.6);
    },
  },
  foglie: {
    top: ['#f0a544', '#e89a3a'],
    body: 'terra',
    drip: ['#d9772c', '#b85a26'],
    mark: (c, r) => {
      for (let i = 0; i < 7; i++) flat(c, oval(8 + r() * 48, 8 + r() * 48, 4.6, 3), ['#e2502e', '#ffd04a', '#c9402e', '#ffe27a'][i % 4]!);
    },
  },
};

for (const [m, g] of Object.entries(THEME.ground ?? {})) Object.assign(LOOKS[m as Material], g);
if (THEME.shade === 'dots') LOOKS.prato.mark = (c, r) => {
  if (r() < 0.5) return;
  const x = 16 + r() * 24, y = 20 + r() * 20;
  stroke(c, `M${x} ${y}l-6 -10l10 6l-6 -10l10 6`, INK, 2); // an upright "M" once the face is laid flat
};

/** Brick joints and pebbles of a wall, in face space (64 × 32). */
function wallMarks(c: Ctx, body: BodyKind, r: () => number, plain: boolean): void {
  if (body === 'roccia') {
    stroke(c, r() < 0.5 ? 'M0 16H64M22 0V16M48 16V32' : 'M0 16H64M42 0V16M14 16V32', THEME.line(0.32), 2);
    stroke(c, 'M0 0H64', THEME.line(0.32), 2);
  } else if (!plain && r() < 0.6) {
    const x = 12 + r() * 34, y = 17 + r() * 8;
    flat(c, oval(x, y, 6, 3.6), 'rgba(255,225,170,.45)');
  }
}

/** Rounded drops of turf along the top of a wall. They repeat every cell, so neighbours join up. */
function drip(c: Ctx, col: string, variant: number): void {
  const drops = variant % 2 ? [12, 9, 13, 8] : [9, 13, 8, 12];
  let d = 'M0 -2H64V4';
  drops.forEach((h, i) => (d += `C${64 - i * 16} ${h + 3} ${48 - i * 16} ${h + 3} ${48 - i * 16} 4`));
  const p = `${d}Z`;
  flat(c, p, col);
  outline(c, p, 1.6);
}

/** Draws one block, top corner of the top face at (32, 0). Odd variants use the darker checker tone; `depth` = blocks above it. */
export function drawCartoonBlock(c: Ctx, kind: BlockKind, variant = 0, depth = 0): void {
  const seed = hashStr(kind) + variant * 7919;
  const isBody = kind.startsWith('body:');
  const body = (isBody ? kind.slice(5) : LOOKS[kind as Material].body) as BodyKind;
  const look = isBody ? null : LOOKS[kind as Material];
  const tones = look?.side ?? BODY[body];
  for (const f of ['L', 'R'] as const) {
    const i = f === 'L' ? 0 : 1;
    inFace(c, f, () => {
      c.fillStyle = tone(tones[i]);
      c.fillRect(0, 0, 64, 33);
      if (THEME.shade === 'soft') {
        // One gradient down the whole wall, whatever block this is.
        const g = c.createLinearGradient(0, -depth * 32, 0, 100 - depth * 32);
        g.addColorStop(0, 'rgba(255,255,255,.2)');
        g.addColorStop(1, 'rgba(140,90,150,.26)');
        c.fillStyle = g;
        c.fillRect(0, 0, 64, 33);
      }
      wallMarks(c, body, rnd(seed + i * 13), !!look?.side);
      if (look?.drip) drip(c, look.drip[i], variant);
      else if (look) {
        c.fillStyle = i ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.26)';
        c.fillRect(0, 0, 64, 6);
      }
    });
  }
  // Printed shade on the right face, on the screen's own grid: its step fits the cells, so dots join up.
  if (THEME.shade === 'dots') poly(c, [[32, 32], [64, 16], [64, 48], [32, 64]], halftone(c));
  if (THEME.shade !== 'cel') {
    // A hair over the edge, so the walls behind don't show between two cells.
    c.lineJoin = 'round';
    c.lineWidth = 1;
    c.strokeStyle = tone(look ? look.top[variant % 2]! : tones[0]);
    poly(c, [[32, 0], [64, 16], [32, 32], [0, 16]]);
    c.stroke();
  }
  inTop(c, () => {
    c.fillStyle = tone(look ? look.top[variant % 2]! : tones[0]);
    c.fillRect(0, 0, 64, 64);
    look?.mark?.(c, rnd(seed + 3));
  });
}

// ---------------------------------------------------------------- edge overlays (64 × 32, on the top diamond)
const CORNER: Record<Edge, [Pt, Pt]> = { br: [[32, 0], [64, 16]], fr: [[64, 16], [32, 32]], fl: [[32, 32], [0, 16]], bl: [[0, 16], [32, 0]] };
const towardsCentre = ([x, y]: Pt, k: number): Pt => [x + (32 - x) * k, y + (16 - y) * k];
const segment = (a: Pt, b: Pt): string => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`;

/** Ink along a ledge, with a glint just inside the two front ones. */
export function drawCartoonRim(c: Ctx, e: Edge): void {
  const [a, b] = CORNER[e];
  const front = e === 'fr' || e === 'fl';
  if (THEME.shade === 'soft') return stroke(c, segment(towardsCentre(a, 0.06), towardsCentre(b, 0.06)), front ? 'rgba(255,255,255,.85)' : 'rgba(255,255,255,.5)', 2.4);
  if (front && THEME.shade === 'cel') stroke(c, segment(towardsCentre(a, 0.13), towardsCentre(b, 0.13)), 'rgba(255,255,255,.55)', 1.8);
  outline(c, segment(towardsCentre(a, 0.03), towardsCentre(b, 0.03)), 2.4);
}

/** Foot of a higher wall: a hard contact shade and a thinner ink line. */
export function drawCartoonAo(c: Ctx, e: Edge): void {
  const [a, b] = CORNER[e];
  poly(c, [a, b, towardsCentre(b, 0.3), towardsCentre(a, 0.3)], THEME.shade === 'cel' ? 'rgba(60,10,90,.24)' : groundShade(c));
  outline(c, segment(a, b), 2);
}

/** Width of the ink overlays along the vertical edges of a wall, px. */
export const WALL_LINE_W = 6;
export function drawWallLine(c: Ctx, length: number): void {
  outline(c, `M3 1.2V${length}`, 2.4);
}

// ---------------------------------------------------------------- water
export function drawCartoonWater(c: Ctx): void {
  poly(c, [[32, 0], [64, 16], [32, 32], [0, 16]], DRAWN_WATER);
}

/** Distance bands of the foam from the shore, in top-face units (64 = a cell). */
const BANDS = [[25, THEME.water.halo], [11, THEME.water.foam]] as const;
const SIDE: Record<Edge, (d: number) => [number, number, number, number]> = {
  br: (d) => [0, 0, 64, d],
  bl: (d) => [0, 0, d, 64],
  fr: (d) => [64 - d, 0, d, 64],
  fl: (d) => [0, 64 - d, 64, d],
};
/** Corners of a tile, as the view offset of the cell touching them only diagonally. */
export const SHORE_CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const CORNER_UV = [[0, 0], [64, 0], [64, 64], [0, 64]] as const;
/** Steps of the foam's gentle swell. */
export const SHORE_FRAMES = 4;

/**
 * Foam of one water tile: along the edges that touch land and around the corners that touch it only
 * diagonally. The whole tile is one drawing, so the bands join up without covering each other.
 */
export function drawShore(c: Ctx, step: number, edges: readonly Edge[], corners: readonly number[]): void {
  const swell = 1 + 0.12 * Math.sin((step / SHORE_FRAMES) * Math.PI * 2);
  inTop(c, () => {
    for (const [band, col] of BANDS) {
      const d = band * swell;
      c.fillStyle = col;
      for (const e of edges) c.fillRect(...SIDE[e](d));
      for (const k of corners) flat(c, oval(CORNER_UV[k]![0], CORNER_UV[k]![1], d, d), col);
    }
  });
  // Waterline of the walls standing behind this tile.
  for (const e of edges) if (e === 'br' || e === 'bl') outline(c, segment(...CORNER[e]), 2.4);
}

/** A little wave, 32 × 10. */
export function drawWave(c: Ctx): void {
  if (THEME.shade === 'soft') return flat(c, oval(16, 5, 11, 1.7), THEME.water.wave);
  stroke(c, 'M4 6q6 -6 12 0t12 0', THEME.water.wave, THEME.water.waveWidth);
}

