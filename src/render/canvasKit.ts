/**
 * Small Canvas 2D toolkit shared by the procedural art (render/outdoorArt.ts, render/catArt.ts).
 * Pure DOM canvas: no Phaser. Textures are registered with `scene.textures.addCanvas`.
 */

import { THEME } from './cartoon/theme';
import { DRAWN } from './style';

export type Ctx = CanvasRenderingContext2D;
export type Rng = () => number;
export type Pt = [number, number];

export const TAU = Math.PI * 2;

/** Deterministic PRNG (mulberry32): same seed, same drawing. */
export function rnd(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Stable per-cell hash, for variants and decoration placement. */
export const cellHash = (x: number, y: number): number => Math.imul((x * 73856093) ^ (y * 19349663), 2654435761) >>> 0;

export const pick = <T>(r: Rng, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;

const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
const rgbOf = (h: number): Pt3 => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
type Pt3 = [number, number, number];

/** CSS colour from 0xRRGGBB or [r, g, b], scaled by f, with alpha. */
export function css(c: number | Pt3, f = 1, a = 1): string {
  const [r, g, b] = typeof c === 'number' ? rgbOf(c) : c;
  return `rgba(${clamp(r * f)},${clamp(g * f)},${clamp(b * f)},${a})`;
}

export function shadeN(c: number, f: number): number {
  const [r, g, b] = rgbOf(c);
  return (clamp(r * f) << 16) | (clamp(g * f) << 8) | clamp(b * f);
}

export function mixN(a: number, b: number, t: number): number {
  const A = rgbOf(a);
  const B = rgbOf(b);
  return (clamp(A[0] + (B[0] - A[0]) * t) << 16) | (clamp(A[1] + (B[1] - A[1]) * t) << 8) | clamp(A[2] + (B[2] - A[2]) * t);
}

/** A canvas of w × h px whose context is scaled by `scale` (draw in design units). */
export function makeCanvas(w: number, h: number, scale = 1): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * scale);
  c.height = Math.ceil(h * scale);
  const x = c.getContext('2d')!;
  if (scale !== 1) x.scale(scale, scale);
  return [c, x];
}

export type Fill = string | CanvasGradient | CanvasPattern;

export function ell(c: Ctx, x: number, y: number, rx: number, ry: number, fill: Fill, rot = 0): void {
  c.beginPath();
  c.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}

export function speck(c: Ctx, r: Rng, n: number, x0: number, y0: number, w: number, h: number, cols: readonly string[], smin: number, smax: number): void {
  for (let i = 0; i < n; i++) {
    c.fillStyle = pick(r, cols);
    const s = smin + r() * (smax - smin);
    c.fillRect(x0 + r() * w, y0 + r() * h, s, s);
  }
}

export function rrect(c: Ctx, x: number, y: number, w: number, h: number, rad: number): void {
  const q = Math.min(rad, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + q, y);
  c.arcTo(x + w, y, x + w, y + h, q);
  c.arcTo(x + w, y + h, x, y + h, q);
  c.arcTo(x, y + h, x, y, q);
  c.arcTo(x, y, x + w, y, q);
  c.closePath();
}

export function poly(c: Ctx, pts: readonly Pt[], fill?: Fill): void {
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])));
  c.closePath();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
}

/** Dark, warm outline of the characters: reads well on grass, water and rock. */
export const OUTLINE = DRAWN ? parseInt(THEME.ink.slice(1), 16) : 0x2b2118;
const CONTOUR = DRAWN ? THEME.sprite.outline : OUTLINE;
/** Outline thickness in design units. */
const O = DRAWN ? THEME.sprite.width : 0.9;

/**
 * Draws in design units at `res` px per unit. In outline mode every shape is drawn inflated, in the
 * outline colour: drawing the silhouette twice (outline pass, then fill pass) gives a clean contour.
 */
export class Pen {
  outline = false;
  private thickness = O;

  constructor(
    private c: Ctx,
    private res: number,
  ) {}

  private col(c: number): number {
    if (this.outline) return CONTOUR;
    return DRAWN && c !== OUTLINE ? THEME.sprite.tone(c) : c;
  }

  private get o(): number {
    return this.outline ? this.thickness : 0;
  }

  ellipse(x: number, y: number, w: number, h: number, color: number, alpha = 1, rot = 0): this {
    const R = this.res;
    const o = this.o;
    ell(this.c, x * R, y * R, (w / 2 + o) * R, (h / 2 + o) * R, css(this.col(color), 1, alpha), rot);
    return this;
  }

  /** Filled polygon; in outline mode it is grown by the outline thickness (round joins). */
  poly(pts: readonly Pt[], color: number, alpha = 1): this {
    const c = this.c;
    const R = this.res;
    const fill = css(this.col(color), 1, alpha);
    poly(c, pts.map(([x, y]) => [x * R, y * R] as Pt), fill);
    if (this.outline) {
      c.lineJoin = 'round';
      c.strokeStyle = fill;
      c.lineWidth = 2 * this.thickness * R;
      c.stroke();
    }
    return this;
  }

  circle(x: number, y: number, r: number, color: number, alpha = 1): this {
    const R = this.res;
    ell(this.c, x * R, y * R, (r + this.o) * R, (r + this.o) * R, css(this.col(color), 1, alpha));
    return this;
  }

  tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, color: number): this {
    const cx = (x1 + x2 + x3) / 3;
    const cy = (y1 + y2 + y3) / 3;
    const R = this.res;
    // Outline: push vertices away from the centroid so every edge moves out by ~O.
    const v = (x: number, y: number): Pt => {
      if (!this.outline) return [x * R, y * R];
      const l = Math.hypot(x - cx, y - cy) || 1;
      const k = (this.thickness * 1.9) / l;
      return [(x + (x - cx) * k) * R, (y + (y - cy) * k) * R];
    };
    poly(this.c, [v(x1, y1), v(x2, y2), v(x3, y3)], css(this.col(color)));
    return this;
  }

  /** Draws `fn` enlarged `k` times around (x, y); outlines keep their thickness. */
  scaled(x: number, y: number, k: number, fn: () => void): void {
    const c = this.c;
    c.save();
    c.translate(x * this.res, y * this.res);
    c.scale(k, k);
    c.translate(-x * this.res, -y * this.res);
    const o = this.thickness;
    this.thickness = o / k;
    fn();
    this.thickness = o;
    c.restore();
  }

  /** Thick line with round ends. */
  line(x1: number, y1: number, x2: number, y2: number, width: number, color: number, alpha = 1): this {
    const c = this.c;
    const R = this.res;
    c.lineCap = 'round';
    c.strokeStyle = css(this.col(color), 1, alpha);
    c.lineWidth = (width + 2 * this.o) * R;
    c.beginPath();
    c.moveTo(x1 * R, y1 * R);
    c.lineTo(x2 * R, y2 * R);
    c.stroke();
    return this;
  }
}

let dots: HTMLCanvasElement | undefined;
/** Printed halftone, `step` units between dots of a row. The default fits the 32 × 16 px grid of the cells. */
export function halftone(c: Ctx, step = 16 / 3): CanvasPattern {
  if (!dots) {
    const [cv, x] = makeCanvas(16, 16);
    for (const q of [4, 12]) ell(x, q, q, 2.7, 2.7, THEME.ink);
    dots = cv;
  }
  const p = c.createPattern(dots, 'repeat')!;
  p.setTransform(new DOMMatrix().scale(step / 16));
  return p;
}

/** A crescent of flat (or printed) shade along the lower right side of the silhouette. */
function hardShade(c: Ctx, sprite: HTMLCanvasElement, d: number): void {
  const [mask, m] = makeCanvas(sprite.width, sprite.height);
  m.fillStyle = THEME.shade === 'dots' ? halftone(m, d * 2.4) : 'rgba(60,10,90,0.24)';
  m.fillRect(0, 0, mask.width, mask.height);
  m.globalCompositeOperation = 'destination-out';
  m.drawImage(sprite, -d, -d);
  c.globalCompositeOperation = 'source-atop';
  c.drawImage(mask, 0, 0);
  c.globalCompositeOperation = 'source-over';
}

/**
 * Character sprite: outline pass + fill pass. The fill layer gets a soft top-down light
 * (shadeTop → shadeBottom, design units) so bodies read as volumes rather than flat shapes.
 */
export function penSprite(w: number, h: number, res: number, fn: (pen: Pen) => void, shadeTop: number, shadeBottom: number): HTMLCanvasElement {
  const [out, oc] = makeCanvas(w * res, h * res);
  const [fill, fc] = makeCanvas(w * res, h * res);
  const p1 = new Pen(oc, res);
  p1.outline = true;
  fn(p1);
  fn(new Pen(fc, res));
  if (DRAWN && THEME.shade !== 'soft') {
    hardShade(fc, fill, (THEME.shade === 'dots' ? 2 : 1.5) * res);
    oc.drawImage(fill, 0, 0);
    return out;
  }
  fc.globalCompositeOperation = 'source-atop';
  const g = fc.createLinearGradient(0, shadeTop * res, 0, shadeBottom * res);
  g.addColorStop(0, 'rgba(255,248,225,0.2)');
  g.addColorStop(0.45, 'rgba(255,248,225,0)');
  g.addColorStop(1, DRAWN ? 'rgba(190,80,130,0.2)' : 'rgba(40,24,50,0.3)');
  fc.fillStyle = g;
  fc.fillRect(0, 0, w * res, h * res);
  oc.drawImage(fill, 0, 0);
  return out;
}
