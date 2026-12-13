/**
 * Water and decorations: animated water tiles and foam (render/TerrainRenderer.ts), and the small
 * decorations scattered on the terrain (tufts, flowers, ferns, reeds, pebbles, water lilies).
 */
import { ell, pick, rnd, TAU, type Ctx, type Pt, type Rng } from './canvasKit';
import { inTop, wavyLine } from './isoPaint';

// ---------------------------------------------------------------- water
export const WATER_FRAMES = 16;
export type Edge = 'br' | 'fr' | 'fl' | 'bl';
const EDGE_MAP: Record<Edge, (a: number, d: number) => Pt> = {
  br: (a, d) => [a, d],
  fl: (a, d) => [a, 64 - d],
  bl: (a, d) => [d, a],
  fr: (a, d) => [64 - d, a],
};

/** Water surface on one tile diamond (64 × 32). Tiles seamlessly and loops over WATER_FRAMES. */
export function drawWater(c: Ctx, frame: number, shallow: boolean): void {
  const ph = (frame / WATER_FRAMES) * TAU;
  inTop(c, () => {
    const g = c.createLinearGradient(0, 0, 64, 64);
    g.addColorStop(0, shallow ? '#4fb2b0' : '#2b7f97');
    g.addColorStop(1, shallow ? '#3a97a2' : '#22657e');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
    if (shallow) {
      const r = rnd(77);
      for (let i = 0; i < 10; i++) ell(c, r() * 64, r() * 64, 5 + r() * 8, 3 + r() * 5, 'rgba(240,226,170,.10)');
    }
    c.lineWidth = 1.1;
    for (let j = -1; j <= 8; j++) {
      c.strokeStyle = 'rgba(10,45,65,.22)';
      wavyLine(c, (u) => j * 8 + 3.5 + 1.8 * Math.sin((TAU * u) / 32 + ph + j * 1.7));
      c.strokeStyle = 'rgba(225,250,255,.20)';
      wavyLine(c, (u) => j * 8 + 1.8 * Math.sin((TAU * u) / 32 + ph + j * 1.7));
    }
    for (const [u, v, o] of [[14, 22, 0], [44, 10, 2.1], [36, 50, 4.2], [56, 38, 1.1]] as const) {
      const a = Math.pow(Math.max(0, Math.sin(ph * 2 + o)), 6);
      if (a > 0.02) {
        c.fillStyle = `rgba(255,255,255,${0.85 * a})`;
        c.fillRect(u - 2, v - 0.6, 4, 1.2);
        c.fillRect(u - 0.6, v - 2, 1.2, 4);
      }
    }
  });
}

/** Deep water as a 64 × 32 rectangle that repeats (for a TileSprite): diamond centred, quarters in the corners. */
export function drawWaterRect(c: Ctx, frame: number): void {
  for (const [dx, dy] of [[0, 0], [-32, -16], [32, -16], [-32, 16], [32, 16]] as const) {
    c.save();
    c.translate(dx, dy);
    drawWater(c, frame, false);
    c.restore();
  }
}

/** Foam along one edge of a water tile, where it meets land (64 × 32, transparent elsewhere). */
export function drawFoam(c: Ctx, frame: number, e: Edge): void {
  const ph = (frame / WATER_FRAMES) * TAU;
  const M = EDGE_MAP[e];
  inTop(c, () => {
    c.beginPath();
    c.moveTo(...M(0, 0));
    for (let a = 0; a <= 64; a += 2) c.lineTo(...M(a, 3.4 + 1.5 * Math.sin(a * 0.42 + ph * 2)));
    c.lineTo(...M(64, 0));
    c.closePath();
    c.fillStyle = 'rgba(245,255,255,.62)';
    c.fill();
    c.strokeStyle = `rgba(240,255,255,${0.22 + 0.18 * Math.sin(ph)})`;
    c.lineWidth = 1.2;
    c.beginPath();
    for (let a = 0; a <= 64; a += 2) {
      const p = M(a, 8 + 1.6 * Math.sin(a * 0.3 - ph * 2) + 1.2 * Math.sin(ph));
      if (a) c.lineTo(...p);
      else c.moveTo(...p);
    }
    c.stroke();
  });
}

// ---------------------------------------------------------------- decorations (64 × 48, anchored at DECO_ANCHOR)
export const DECO_W = 64;
export const DECO_H = 48;
export const DECO_ANCHOR: Pt = [32, 40];
export type DecoKind = 'ciuffo' | 'fiori' | 'felce' | 'canne' | 'sassi' | 'ninfee';

function decoTuft(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  ell(c, x, y, 7, 2.6, 'rgba(20,25,10,.25)');
  c.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 1.8, l = 5 + r() * 7;
    c.strokeStyle = pick(r, ['#3f7a28', '#4d8a2c', '#62a03a', '#79b046', '#9cbc58']);
    c.lineWidth = 0.9 + r() * 0.5;
    c.beginPath();
    c.moveTo(x + (r() - 0.5) * 5, y);
    c.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.7, x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
  c.lineCap = 'butt';
}
function decoFern(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  ell(c, x, y, 10, 3.4, 'rgba(20,25,10,.25)');
  for (let f = 0; f < 7; f++) {
    const a = Math.PI + 0.25 + (f / 6) * (Math.PI - 0.5), l = 11 + r() * 5;
    const ex = x + Math.cos(a) * l * 1.3, ey = y + Math.sin(a) * l * 0.9 - 2, my = Math.min(y, ey) - 5;
    c.strokeStyle = '#3a6a24';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo((x + ex) / 2, my, ex, ey);
    c.stroke();
    for (let t = 0.15; t < 1; t += 0.1) {
      const px = (1 - t) * (1 - t) * x + 2 * (1 - t) * t * ((x + ex) / 2) + t * t * ex;
      const py = (1 - t) * (1 - t) * y + 2 * (1 - t) * t * my + t * t * ey;
      const s = 2.6 * (1 - t) + 0.6;
      ell(c, px - s * 0.5, py - 0.5, s * 0.6, s * 0.3, pick(r, ['#4f8a2c', '#62a03a', '#5a9a34']), -0.6);
      ell(c, px + s * 0.5, py - 0.5, s * 0.6, s * 0.3, pick(r, ['#4f8a2c', '#62a03a', '#5a9a34']), 0.6);
    }
  }
}
function decoReeds(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  c.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const bx = x + (r() - 0.5) * 14, l = 16 + r() * 16, lean = (r() - 0.5) * 5;
    c.strokeStyle = pick(r, ['#6e8a42', '#7a9448', '#5f7a3a', '#8aa456']);
    c.lineWidth = 1 + r() * 0.4;
    c.beginPath();
    c.moveTo(bx, y + (r() - 0.5) * 3);
    c.quadraticCurveTo(bx + lean * 0.3, y - l * 0.6, bx + lean, y - l);
    c.stroke();
    if (i % 3 === 0) {
      c.strokeStyle = '#6a4428';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(bx + lean * 0.8, y - l + 2);
      c.lineTo(bx + lean * 0.9, y - l + 7);
      c.stroke();
    }
  }
  c.lineCap = 'butt';
}
function decoPebbles(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  for (const [dx, dy, s] of [[-6, 1, 4.4], [3, -1, 3.2], [7, 2, 2.4], [-1, 3, 2]] as const) {
    ell(c, x + dx + 0.6, y + dy + 1, s, s * 0.55, 'rgba(20,20,10,.35)');
    ell(c, x + dx, y + dy, s, s * 0.62, pick(r, ['#a49a88', '#8e8676', '#bdb29c', '#9a948a']));
    ell(c, x + dx - s * 0.25, y + dy - s * 0.25, s * 0.5, s * 0.25, 'rgba(255,255,255,.35)');
  }
}
function decoFlowers(c: Ctx, r: Rng): void {
  const [x, y] = DECO_ANCHOR;
  decoTuft(c, rnd(36));
  for (let i = 0; i < 5; i++) {
    const fx = x + (r() - 0.5) * 12, fy = y - 6 - r() * 8;
    c.strokeStyle = '#3f7a28';
    c.lineWidth = 0.7;
    c.beginPath();
    c.moveTo(fx, y);
    c.lineTo(fx, fy);
    c.stroke();
    if (i % 2) {
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + 0.4;
        ell(c, fx + Math.cos(a) * 1.6, fy + Math.sin(a) * 1.2, 1.6, 1.2, '#e8382a');
      }
      ell(c, fx, fy, 0.8, 0.8, '#2a1a1a');
    } else {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        ell(c, fx + Math.cos(a) * 1.7, fy + Math.sin(a) * 1.1, 1, 0.5, '#ffffff', a);
      }
      ell(c, fx, fy, 0.9, 0.8, '#f2b830');
    }
  }
}
function decoLily(c: Ctx): void {
  const [x, y] = DECO_ANCHOR;
  for (const [dx, dy, s, rot] of [[-5, 2, 8, 0.3], [6, -1, 6, -0.5]] as const) {
    c.beginPath();
    c.ellipse(x + dx, y + dy, s, s * 0.5, 0, rot + 0.25, rot + TAU - 0.25);
    c.lineTo(x + dx, y + dy);
    c.closePath();
    c.fillStyle = '#4f8f3a';
    c.fill();
    c.strokeStyle = '#2f5e22';
    c.lineWidth = 0.6;
    c.stroke();
    ell(c, x + dx - s * 0.2, y + dy - s * 0.12, s * 0.5, s * 0.2, 'rgba(200,240,160,.3)');
  }
  const fx = x - 4, fy = y - 1;
  for (let k = 0; k < 7; k++) {
    const a = Math.PI + (k / 6) * Math.PI;
    ell(c, fx + Math.cos(a) * 2.2, fy + Math.sin(a) * 1.8, 1.8, 0.9, k % 2 ? '#f6b8d0' : '#fbd6e4', a);
  }
  ell(c, fx, fy, 1.1, 0.8, '#f2c830');
}

export function drawDeco(c: Ctx, kind: DecoKind, seed: number): void {
  const r = rnd(seed);
  const fn: Record<DecoKind, (c: Ctx, r: Rng) => void> = { ciuffo: decoTuft, fiori: decoFlowers, felce: decoFern, canne: decoReeds, sassi: decoPebbles, ninfee: decoLily };
  fn[kind](c, r);
}

